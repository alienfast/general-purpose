#!/usr/bin/env node
// Gate the pnpm-lock.yaml invariant the debug/supports-color packageExtension in pnpm-workspace.yaml exists to
// create — see .claude/rules/dependencies.md's "Peer-resolution unity" section for the mechanism.
//
// Nothing else in `pnpm check` observes this: types/biome/madge/markdownlint pass identically on a forked graph,
// and CI's `--frozen-lockfile` only compares the recorded checksum, never graph shape. A regression here is silent
// until a component using useTheme() inside @alienfast/ui starts returning MUI's default theme instead of the host's.
//
// Two assertions, both read straight from the committed lockfile text (no install; the only structure parsed is the
// document split and the top-level section boundaries, so no YAML parser is needed):
//  1. Zero `(supports-color@…)` peer-suffix coordinates anywhere in the file — that coordinate forking is exactly what
//     the packageExtension collapses by making supports-color debug's own optionalDependency instead of a peer.
//  2. Exactly one snapshot key for each of the HUB_PACKAGES below — the fork-prone hubs a fresh resolve can still
//     split via a *different* axis (a second babel-plugin-macros/lightningcss/uglify-js major forking styled-jsx ->
//     next, or an Emotion/MUI peer set diverging some other way). Asserting on the hub packages catches that class
//     without needing to know its coordinate in advance.
//
// Assertion 2 reads only the `snapshots:` section of the LAST YAML document. A pnpm that manages itself via
// `packageManager` prepends a self-management document (its own `packages:`/`snapshots:`) before the main lockfile,
// and scanning from the first `snapshots:` to end of file would sweep the main document's bare-keyed `packages:`
// section in as if it were snapshots. The self-management document carries its own top-level `importers:` too, so the
// `importers:` check cannot tell the two documents apart: the last-document rule is what selects the main one, and a
// last document whose importers carry `packageManagerDependencies:` (the self-management marker) is rejected as a
// reordered lockfile rather than read.
//
// `--self-test` is the negative control: it runs the same `checkLockfile` over synthetic lockfile texts and asserts it
// passes the healthy shapes and flags the broken ones.

import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const LOCKFILE_REL = 'pnpm-lock.yaml'
const SCRIPT_REL = 'scripts/checks/check-graph-unity.mjs'
// @sentry/nextjs: a second snapshot would fork the Storybook module spy from the instance @alienfast/ui imports.
// @apollo/client: hooks bind to the ApolloContext of the copy they resolve, so a second snapshot (a peer coordinate, a mixed-major bump) gives a provider
// and its consumers two contexts.
const HUB_PACKAGES = ['@emotion/react', '@mui/material', 'next', '@sentry/nextjs', '@apollo/client']

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\/]/gu, '\\$&')

// Matches a `snapshots:` map key for exactly `name` — 2-space indent, then the name immediately followed
// by `@<version+peer-suffix>`, then the key's closing `:` (optionally quoted, optionally with an inline `{}`) at
// end of line. Anchoring the name to the start of the key (right after the indent/quote) is what excludes a false
// positive like `@emotion/styled@11.14.1(@emotion/react@…)`, where @emotion/react appears only as another
// package's peer suffix, not as that line's own key. The pattern is only sound inside the snapshots window:
// the `packages:` section uses the same bare 2-space keys.
const snapshotKeyPattern = (name) =>
  new RegExp(`^  '?${escapeRegex(name)}@.*?'?:\\s*(\\{\\})?\\s*$`, 'u')

// Splits the file into YAML documents, each with the 0-based index of its first line in the file so reported line numbers
// stay absolute. Documents are separated by lines that are exactly `---`.
function splitDocuments(lines) {
  const documents = []
  let offset = 0
  let current = []
  for (let i = 0; i <= lines.length; i++) {
    if (i === lines.length || lines[i] === '---') {
      documents.push({ lines: current, offset })
      offset = i + 1
      current = []
    } else {
      current.push(lines[i])
    }
  }
  return documents
}

// The last non-blank document: a trailing separator yields an empty last document, which is skipped like any other blank one.
const mainDocument = (lines) =>
  splitDocuments(lines).findLast((doc) => doc.lines.some((line) => line.trim() !== ''))

// The `[start, end)` line range of a top-level section: its header line plus the indented or blank lines that follow.
function sectionBounds(doc, name) {
  const start = doc.lines.indexOf(`${name}:`)
  if (start === -1) return undefined
  let end = start + 1
  while (end < doc.lines.length && (doc.lines[end] === '' || /^\s/u.test(doc.lines[end]))) end++
  return { end, start }
}

// pnpm writes `packageManagerDependencies:` only under the self-management document's importer project.
const SELF_MANAGEMENT_MARKER = '    packageManagerDependencies:'

function findSnapshotKeys(doc, name) {
  const bounds = sectionBounds(doc, 'snapshots')
  if (!bounds) return { error: `no top-level "snapshots:" section found in ${LOCKFILE_REL}` }
  const pattern = snapshotKeyPattern(name)
  const matches = []
  for (let i = bounds.start + 1; i < bounds.end; i++) {
    const line = doc.lines[i]
    if (pattern.test(line)) matches.push({ line: doc.offset + i + 1, text: line.trim() })
  }
  return { matches }
}

function checkLockfile(text) {
  const lines = text.split('\n')

  const doc = mainDocument(lines)
  const importers = doc && sectionBounds(doc, 'importers')
  if (!importers)
    return {
      error:
        `the last YAML document in ${LOCKFILE_REL} has no top-level "importers:" — the lockfile shape changed; ` +
        'this gate needs updating, not silencing',
    }
  if (doc.lines.slice(importers.start, importers.end).includes(SELF_MANAGEMENT_MARKER))
    return {
      error:
        `the last YAML document in ${LOCKFILE_REL} is pnpm's self-management document (its importers carry ` +
        'packageManagerDependencies) — the document order changed; this gate needs updating, not silencing',
    }

  const forkedCoordinateLines = []
  lines.forEach((line, index) => {
    if (line.includes('(supports-color@'))
      forkedCoordinateLines.push({ line: index + 1, text: line.trim() })
  })

  const hubResults = new Map()
  for (const name of HUB_PACKAGES) {
    const result = findSnapshotKeys(doc, name)
    if (result.error) return { error: result.error }
    hubResults.set(name, result.matches)
  }

  const problems = []
  if (forkedCoordinateLines.length > 0) {
    problems.push(
      `${forkedCoordinateLines.length} (supports-color@…) coordinate(s) survived the packageExtension — the debug -> ` +
        'supports-color peer is forking again, and useTheme() inside a @alienfast/ui component may start returning ' +
        "MUI's default theme:",
    )
    for (const { line, text: lineText } of forkedCoordinateLines)
      problems.push(`    ${LOCKFILE_REL}:${line}  ${lineText}`)
  }
  for (const [name, matches] of hubResults) {
    if (matches.length === 1) continue
    problems.push(
      matches.length === 0
        ? `0 snapshot keys found for ${name} — the matcher or the lockfile shape changed; this gate needs updating, not silencing`
        : `${matches.length} distinct snapshot keys for ${name} — a fresh resolve split this hub into multiple physical copies:`,
    )
    for (const { line, text: lineText } of matches)
      problems.push(`    ${LOCKFILE_REL}:${line}  ${lineText}`)
  }

  return { forkedCoordinateCount: forkedCoordinateLines.length, hubResults, problems }
}

const PACKAGES_SECTION = [
  'packages:',
  '',
  "  '@emotion/react@11.14.0':",
  '    resolution: {integrity: sha512-a}',
  '',
  "  '@mui/material@7.3.0':",
  '    resolution: {integrity: sha512-b}',
  '',
  '  next@16.4.0:',
  '    resolution: {integrity: sha512-c}',
  '',
  "  '@sentry/nextjs@10.0.0':",
  '    resolution: {integrity: sha512-f}',
  '',
  "  '@apollo/client@4.0.0':",
  '    resolution: {integrity: sha512-g}',
  '',
]

const hubSnapshotLines = (
  nextKeys = ['next@16.4.0(react@19.0.0)'],
  sentryKeys = ["'@sentry/nextjs@10.0.0(next@16.4.0(react@19.0.0))(react@19.0.0)'"],
  apolloKeys = ["'@apollo/client@4.0.0(react-dom@19.0.0(react@19.0.0))(react@19.0.0)'"],
) => [
  "  '@emotion/react@11.14.0(@types/react@19.0.0)(react@19.0.0)':",
  '    dependencies:',
  '      react: 19.0.0',
  '',
  "  '@emotion/styled@11.14.1(@emotion/react@11.14.0(react@19.0.0))(react@19.0.0)':",
  '    dependencies:',
  '      react: 19.0.0',
  '',
  "  '@mui/material@7.3.0(@emotion/react@11.14.0(react@19.0.0))(react@19.0.0)':",
  '    dependencies:',
  '      react: 19.0.0',
  '',
  ...nextKeys.flatMap((key) => [`  ${key}:`, '    dependencies:', '      react: 19.0.0', '']),
  ...sentryKeys.flatMap((key) => [`  ${key}:`, '    dependencies:', '      react: 19.0.0', '']),
  ...apolloKeys.flatMap((key) => [`  ${key}:`, '    dependencies:', '      react: 19.0.0', '']),
]

const mainDocLines = ({
  nextKeys,
  sentryKeys,
  apolloKeys,
  withHubs = true,
  extraImporterLines = [],
  afterSnapshots = [],
  extraSnapshotLines = [],
} = {}) => [
  "lockfileVersion: '9.0'",
  '',
  'importers:',
  '',
  '  .:',
  '    dependencies:',
  '      next:',
  '        specifier: 16.4.0',
  '        version: 16.4.0(react@19.0.0)',
  ...extraImporterLines,
  '',
  ...PACKAGES_SECTION,
  'snapshots:',
  '',
  ...(withHubs ? hubSnapshotLines(nextKeys, sentryKeys, apolloKeys) : []),
  ...extraSnapshotLines,
  ...afterSnapshots,
]

const selfManagementDocLines = [
  "lockfileVersion: '9.0'",
  '',
  'importers:',
  '',
  '  .:',
  '    configDependencies: {}',
  '    packageManagerDependencies:',
  '      pnpm:',
  '        specifier: 12.12.1',
  '        version: 12.12.1',
  '',
  ...PACKAGES_SECTION,
  "  '@pnpm/exe.darwin-arm64@12.12.1':",
  '    resolution: {integrity: sha512-d}',
  '    cpu: [arm64]',
  '    os: [darwin]',
  '',
  '  pnpm@12.12.1:',
  '    resolution: {integrity: sha512-e}',
  '    hasBin: true',
  '',
  'snapshots:',
  '',
  ...hubSnapshotLines(),
  "  '@pnpm/exe.darwin-arm64@12.12.1':",
  '    optional: true',
  '',
  '  pnpm@12.12.1:',
  '    optionalDependencies:',
  "      '@pnpm/exe.darwin-arm64': 12.12.1",
  '',
]

const join2 = (...parts) => parts.map((lines) => lines.join('\n')).join('\n---\n')

function selfTest() {
  const failures = []
  let count = 0
  const expect = (name, ok, detail) => {
    count++
    if (!ok) failures.push(`  ${name}: ${detail()}`)
  }
  const describe = (result) => JSON.stringify(result.error ?? result.problems)

  const single = checkLockfile(mainDocLines().join('\n'))
  expect('single-document lockfile passes', !single.error && single.problems.length === 0, () =>
    describe(single),
  )

  const twoDoc = checkLockfile(join2(selfManagementDocLines, mainDocLines()))
  expect(
    'two-document lockfile (self-management document first) passes',
    !twoDoc.error && twoDoc.problems.length === 0,
    () => describe(twoDoc),
  )

  const leadingSeparator = checkLockfile(
    `---\n${join2(selfManagementDocLines, mainDocLines())}\n---\n`,
  )
  expect(
    'leading and trailing --- do not create a bogus last document',
    !leadingSeparator.error && leadingSeparator.problems.length === 0,
    () => describe(leadingSeparator),
  )

  const splitText = join2(
    selfManagementDocLines,
    mainDocLines({
      nextKeys: ['next@16.4.0(react@19.0.0)', 'next@16.4.0(react@19.0.0)(sass@1.0.0)'],
    }),
  )
  const split = checkLockfile(splitText)
  const headings = split.problems?.filter((problem) => !problem.startsWith('    ')) ?? []
  expect(
    'two distinct next snapshot keys in the main document flag next and only next',
    headings.length === 1 && headings[0].startsWith('2 distinct snapshot keys for next '),
    () => describe(split),
  )
  const splitLines = splitText.split('\n')
  const reportedLines = split.problems?.filter((problem) => problem.startsWith('    ')) ?? []
  expect(
    'reported line numbers are absolute lines of the multi-document file',
    reportedLines.length === 2 &&
      reportedLines.every((problem) => {
        const [, number, lineText] = problem.match(/^ {4}pnpm-lock\.yaml:(\d+) {2}(.*)$/u) ?? []
        return number !== undefined && splitLines[Number(number) - 1].trim() === lineText
      }),
    () => describe(split),
  )

  const splitSentry = checkLockfile(
    join2(
      selfManagementDocLines,
      mainDocLines({
        sentryKeys: [
          "'@sentry/nextjs@10.0.0(next@16.4.0(react@19.0.0))(react@19.0.0)'",
          "'@sentry/nextjs@10.0.0(next@16.4.0(react@19.0.0))(postcss@8.5.0)(react@19.0.0)'",
        ],
      }),
    ),
  )
  const sentryHeadings =
    splitSentry.problems?.filter((problem) => !problem.startsWith('    ')) ?? []
  expect(
    'two distinct @sentry/nextjs snapshot keys flag @sentry/nextjs and only it',
    sentryHeadings.length === 1 &&
      sentryHeadings[0].startsWith('2 distinct snapshot keys for @sentry/nextjs '),
    () => describe(splitSentry),
  )

  const splitApollo = checkLockfile(
    join2(
      selfManagementDocLines,
      mainDocLines({
        apolloKeys: [
          "'@apollo/client@4.0.0(react-dom@19.0.0(react@19.0.0))(react@19.0.0)'",
          "'@apollo/client@4.1.0(react-dom@19.0.0(react@19.0.0))(react@19.0.0)'",
        ],
      }),
    ),
  )
  const apolloHeadings =
    splitApollo.problems?.filter((problem) => !problem.startsWith('    ')) ?? []
  expect(
    'two distinct @apollo/client snapshot keys flag @apollo/client and only it',
    apolloHeadings.length === 1 &&
      apolloHeadings[0].startsWith('2 distinct snapshot keys for @apollo/client '),
    () => describe(splitApollo),
  )

  const forked = checkLockfile(
    mainDocLines({
      extraSnapshotLines: [
        '  debug@4.4.0(supports-color@8.1.1):',
        '    dependencies:',
        '      ms: 2.1.3',
        '',
      ],
    }).join('\n'),
  )
  expect(
    'a (supports-color@ coordinate is flagged',
    forked.problems?.length === 2 &&
      forked.problems[0].startsWith('1 (supports-color@…) coordinate(s)'),
    () => describe(forked),
  )

  const reordered = checkLockfile(join2(mainDocLines(), selfManagementDocLines))
  expect(
    'a lockfile whose last document is the self-management document names the reorder',
    typeof reordered.error === 'string' && reordered.error.includes('self-management document'),
    () => describe(reordered),
  )

  const noHubs = checkLockfile(join2(selfManagementDocLines, mainDocLines({ withHubs: false })))
  const zeroKeyHeadings = noHubs.problems?.filter((problem) => !problem.startsWith('    ')) ?? []
  expect(
    'a main document with no hub snapshot keys flags every hub',
    zeroKeyHeadings.length === HUB_PACKAGES.length &&
      HUB_PACKAGES.every((name, index) =>
        zeroKeyHeadings[index].startsWith(`0 snapshot keys found for ${name} `),
      ),
    () => describe(noHubs),
  )

  const lookalikeMarkers = checkLockfile(
    join2(
      selfManagementDocLines,
      mainDocLines({
        extraImporterLines: [
          '      packageManagerDependencies: 1.0.0',
          '',
          '  packageManagerDependencies:',
          '    dependencies: {}',
        ],
      }),
    ),
  )
  expect(
    'packageManagerDependencies: off the importer-project level is not the self-management marker',
    !lookalikeMarkers.error && lookalikeMarkers.problems.length === 0,
    () => describe(lookalikeMarkers),
  )

  const markerOutsideImporters = checkLockfile(
    join2(
      selfManagementDocLines,
      mainDocLines({
        extraSnapshotLines: [
          '  some-pkg@1.0.0:',
          '    packageManagerDependencies:',
          '      pnpm: 12.12.1',
          '',
        ],
      }),
    ),
  )
  expect(
    "the marker line outside the last document's importers: section is not read",
    !markerOutsideImporters.error && markerOutsideImporters.problems.length === 0,
    () => describe(markerOutsideImporters),
  )

  const noImporters = checkLockfile(
    join2(
      mainDocLines(),
      selfManagementDocLines.filter((line) => line !== 'importers:'),
    ),
  )
  expect(
    'a last document without importers: returns the shape-change error',
    typeof noImporters.error === 'string' &&
      noImporters.error.includes('no top-level "importers:"'),
    () => describe(noImporters),
  )

  const noSnapshots = checkLockfile(mainDocLines().join('\n').replace('snapshots:', 'snapshotz:'))
  expect(
    'a main document without snapshots: returns the missing-section error',
    typeof noSnapshots.error === 'string' &&
      noSnapshots.error.includes('no top-level "snapshots:" section'),
    () => describe(noSnapshots),
  )

  const trailingSection = checkLockfile(
    join2(
      selfManagementDocLines,
      mainDocLines({ afterSnapshots: ['foo:', '', '  next@1.0.0:', '    bar: baz', ''] }),
    ),
  )
  expect(
    'a hub-shaped key in a top-level section after snapshots: is not counted',
    !trailingSection.error && trailingSection.problems.length === 0,
    () => describe(trailingSection),
  )

  if (failures.length > 0) {
    console.error(
      `✗ check-graph-unity self-test FAILED — ${SCRIPT_REL} does not behave as it claims to:`,
    )
    for (const failure of failures) console.error(failure)
    return 1
  }
  console.log(`✓ check-graph-unity self-test: ${count} fixtures passed`)
  return 0
}

const USAGE = [
  `usage: node ${SCRIPT_REL} [--self-test]`,
  '',
  '  --self-test    assert the check passes healthy lockfile shapes and flags broken ones',
].join('\n')

const args = process.argv.slice(2)
const unknown = args.filter((arg) => arg !== '--self-test')
if (unknown.length > 0) {
  console.error(`✗ unrecognized argument(s): ${unknown.join(' ')}`)
  console.error(USAGE)
  process.exit(1)
}

if (args.includes('--self-test')) process.exit(selfTest())

let lockfileText
try {
  lockfileText = readFileSync(join(ROOT, LOCKFILE_REL), 'utf8')
} catch (err) {
  console.error(`✗ could not read ${LOCKFILE_REL}: ${err.message}`)
  process.exit(1)
}

const result = checkLockfile(lockfileText)
if (result.error) {
  console.error(`✗ ${result.error}`)
  process.exit(1)
}

if (result.problems.length > 0) {
  console.error('✗ dependency graph unity:')
  for (const line of result.problems) console.error(line)
  process.exit(1)
}

const hubSummary = [...result.hubResults.keys()].join(', ')
console.log(
  `✓ dependency graph unity: 0 (supports-color@…) coordinates, 1 snapshot key each for ${hubSummary}`,
)
