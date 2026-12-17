#!/usr/bin/env node
// Gate story export names that repeat across behavior story files.
//
// `.claude/rules/storybook.md` § A shared mechanism is pinned once says a shared mechanism's outcome matrix lives at one home and every other consumer keeps
// only the fewest wiring arms. That was prose: nothing failed when a session pasted a home's arms into a second behavior file, and every copy then ran in
// the browser lane on each change to the mechanism. A story export name present in more than MAX_FILES behavior story files is the cheap tell, so this
// lane fails on one unless ALLOWED records it as `[name, files, reason]`: the file count when the judgment was made, and why that repeat is acceptable.
//
// A repeat is a signal, not proof, which is why ALLOWED carries judgments rather than a bare name list. It carries the count too, because an exemption
// with no ceiling lets the next paste of the same arm into another file pass: the lane fails when a name's file count moves off the recorded one. Growth
// is either a new component's own arm or a wiring arm into the recorded home (raise the count), or a copied mechanism arm (delete the copy). Shrinkage
// lowers the count so a consolidation cannot silently re-grow to its old size, and a name back down to one file loses its entry. Entries tagged
// `consolidation candidate` are genuine copies nobody has resolved yet; delete each as its repeat is consolidated. `--list` regenerates the audit:
// every repeated name with its recorded and actual file count, its files, and its reason or `unallowed`.
//
// Text, not a parser: every top-level export of a behavior file is `export default meta` or a column-0 `export const <Name>`. A column-0 `export { … }`,
// `export *`, function, let, var, class, enum or destructuring export, a bare `export` line, and an `export const` line ending in a comma (the shape Biome
// gives a multi-declarator declaration) are errors instead of silently uncounted names. A column-0 `export const` inside a template literal is counted, a
// loud false red. Behavior story files only are counted: the rule above governs them, and spec stories (`*.stories.tsx`) are outside it. The walk mirrors
// `.storybook/main.ts`'s story globs: `src` and `test` under `packages/*`, every story extension, skipping only `node_modules`. One divergence:
// a symlinked directory below a source root is not followed, where Storybook's glob follows it.

import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const CHECK_NAME = 'story export repeat check'
const SCRIPT_REL = 'scripts/checks/check-story-export-repeats.mjs'
const LIST_COMMAND = `node ${SCRIPT_REL} --list`
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

const MAX_FILES = 1
const BEHAVIOR_FILE_RE = /\.behavior\.stories\.(?:js|jsx|ts|tsx)$/
const WORKSPACE_PARENTS = ['packages']
const SOURCE_DIRECTORIES = ['src', 'test']
const SKIPPED_DIRECTORY = 'node_modules'
const BOM = String.fromCharCode(0xfeff)

const EXPORT_RE = /^export\s+const\s+([A-Za-z0-9_$]+)/
const MULTI_DECLARATOR_RE = /^export\s+const\s.*,\s*$/
const UNSUPPORTED_EXPORT_RE =
  /^export(?:\s*$|\s*[{*]|\s+(?:(?:async\s+)?function\b|let\b|var\b|class\b|enum\b|const\s+[^A-Za-z0-9_$\s]))/

const CATEGORIES = [
  'wiring arm',
  'factory re-export',
  'consolidation candidate',
  'per-component vocabulary',
]

// `homes` are repo-relative paths the check verifies exist, so a moved home fails here instead of leaving its reasons pointing nowhere.
const reason = (category, text, homes = []) => ({ category, homes, text })

const wiringArmInto = (homes, what) => {
  const list = [homes].flat()
  return reason('wiring arm', `routes ${what}; the matrix is pinned at ${list.join(' and ')}`, list)
}

const NO_HOME = 'no behavior file, test or file header declares a home for it'

const consolidationCandidate = (mechanism, homeNote = NO_HOME, homes = []) =>
  reason(
    'consolidation candidate',
    `${mechanism}; ${homeNote}; the home and the fewest wiring arms are still to be chosen`,
    homes,
  )

const perComponent = (text) => reason('per-component vocabulary', text)

const DATE_HOME = 'packages/form/src/date/DateText.behavior.stories.tsx'
const AUTOCOMPLETE_HOME = 'packages/form/src/auto-complete/AutoComplete.behavior.stories.tsx'

const W_DATE_ENTRY = wiringArmInto(
  DATE_HOME,
  "each date component's own blur and onChange/onAccept paths into useDateEntry, as both files declare",
)
const W_LIST_SEARCH = wiringArmInto(
  AUTOCOMPLETE_HOME,
  "ListSearch's {...rest} pass-through into AutoComplete's select, while raw/Autocomplete drives MUI's component directly",
)
const PC_AUTOCOMPLETE_TYPING = perComponent(
  "AutoComplete pins its own freeSolo commit to the form value; raw/Autocomplete drives MUI's component directly and asserts no form value",
)
const CC_UNMAPPED_FORM_ERRORS = consolidationCandidate(
  'Submit pins that its button stays enabled after a failed submit, while CardContentError and DialogContentError are thin wrappers over the shared ' +
    'UnmappedFormErrors and each re-run its form-level-error arm',
  'UnmappedFormErrors has no behavior file or test',
)
const PC_DATE_HIDDEN_INPUT = perComponent(
  "each date component passes its own forwardInputOnChange to useDateField, and the arm pins that component's own value; DatePicker's opposite value " +
    'is pinned under its own name',
)
const PC_TEXT_ENTRY = perComponent(
  'DateText types through the shared useDateEntry (DateText.behavior.stories.tsx is its home), ' +
    'while Phone, raw/DateField and Text each drive their own control',
)
const PC_VALUE_CHANGE = perComponent(
  'each control pins that its own form value and onChange agree; Num, Select and Text all wrap internal/TextBase, which has no behavior file of its own',
)
const PC_VALUE_CHANGED = perComponent(
  'each control pins that its own form value and onChange agree; Checkbox, RadioGroup and Switch all wrap useControl, which has no behavior file of its own',
)

// Entry order is the audit order; `--list` is the sorted view. The count is the number of behavior files exporting the name when the reason was judged.
const ALLOWED_ENTRIES = [
  // Date entry: DateText is the home, DateTimePicker re-runs the rows over its own paths
  ['ClickingSaveInsideAnUnacceptableEntryRefusesSubmit', 2, W_DATE_ENTRY],
  ['CompletingTheEntryClearsTheErrorAndSubmits', 2, W_DATE_ENTRY],
  ['EnterInsideAnUnacceptableEntryRefusesSubmit', 2, W_DATE_ENTRY],
  ['FullClearOnANullableSchemaSubmitsNull', 2, W_DATE_ENTRY],
  ['FullClearOnARequiredSchemaShowsRequired', 2, W_DATE_ENTRY],
  ['HiddenInputChangeGoesToTheMuiHandler', 2, PC_DATE_HIDDEN_INPUT],
  ['LeavingAnUnacceptableEntryShowsItsError', 2, W_DATE_ENTRY],
  ['ReplacingTheModelClearsTheRefusal', 2, W_DATE_ENTRY],
  ['SelectAllClearOnANullableSchemaSubmitsNull', 2, W_DATE_ENTRY],
  ['SelectAllClearOnARequiredSchemaShowsRequired', 2, W_DATE_ENTRY],
  ['TypingInsideATouchedFieldRaisesNoError', 2, W_DATE_ENTRY],
  ['TypingSectionBySectionKeepsEverySection', 2, W_DATE_ENTRY],

  // AutoComplete
  ['SelectFromDropdown', 3, W_LIST_SEARCH],
  ['TypeAndBackspace', 2, PC_AUTOCOMPLETE_TYPING],

  // Form-level errors
  ['SubmitFailed', 3, CC_UNMAPPED_FORM_ERRORS],

  // Per-component vocabulary: generic names over different controls
  ['TextEntry', 4, PC_TEXT_ENTRY],
  ['ValueChange', 3, PC_VALUE_CHANGE],
  ['ValueChanged', 3, PC_VALUE_CHANGED],
]

// Built from pairs so a name listed twice is an error instead of the later entry silently winning.
function buildAllowed(entries, root) {
  const allowed = new Map()
  const errors = []
  for (const [name, files, entryReason] of entries) {
    const label = `ALLOWED entry "${name}"`
    if (!Number.isInteger(files) || files <= MAX_FILES)
      errors.push(
        `${label} records ${files} file(s) — the count must be an integer above ${MAX_FILES}, because a name in ${MAX_FILES} file or fewer is not a repeat`,
      )
    if (typeof entryReason?.text !== 'string' || entryReason.text.trim() === '') {
      errors.push(`${label} has no reason`)
    } else {
      const homes = entryReason.homes ?? []
      if (!CATEGORIES.includes(entryReason.category))
        errors.push(
          `${label} has category "${entryReason.category}" — use one of: ${CATEGORIES.join(', ')}`,
        )
      if (entryReason.category === 'wiring arm' && homes.length === 0)
        errors.push(`${label} is a wiring arm but names no home to route into`)
      for (const home of homes)
        if (!existsSync(join(root, home)))
          errors.push(
            `${label} names home ${home}, which does not exist — point it at where the matrix is pinned now`,
          )
    }
    if (allowed.has(name))
      errors.push(`ALLOWED lists "${name}" twice — keep one entry carrying its count and reason`)
    allowed.set(name, { files, reason: entryReason })
  }
  return { allowed, errors }
}

const isDirectory = (path) => {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

function walk(absDir, root, out) {
  for (const entry of readdirSync(absDir, { withFileTypes: true })) {
    if (entry.name === SKIPPED_DIRECTORY) continue
    const abs = join(absDir, entry.name)
    if (entry.isDirectory()) walk(abs, root, out)
    else if (BEHAVIOR_FILE_RE.test(entry.name)) out.push(relative(root, abs))
  }
}

function collectBehaviorFiles(root) {
  const errors = []
  const files = []
  let sourceRoots = 0
  for (const parent of WORKSPACE_PARENTS) {
    const parentAbs = join(root, parent)
    if (!isDirectory(parentAbs)) {
      errors.push(`configured workspace directory is missing: ${parent}/`)
      continue
    }
    for (const workspace of readdirSync(parentAbs, { withFileTypes: true })) {
      for (const source of SOURCE_DIRECTORIES) {
        const abs = join(parentAbs, workspace.name, source)
        if (!isDirectory(abs)) continue
        sourceRoots++
        walk(abs, root, files)
      }
    }
  }
  if (sourceRoots === 0)
    errors.push(
      `no ${WORKSPACE_PARENTS.join('|')}/*/${SOURCE_DIRECTORIES.join('|')} directory exists — the walk reached nothing, so this lane would pass without reading a story`,
    )
  else if (files.length === 0)
    errors.push(
      `found 0 *.behavior.stories.* files — this lane exists to count exports across them, so zero means detection is broken (a rename of the suffix or the story globs) rather than the files being gone`,
    )
  return { errors, files: files.sort(), sourceRoots }
}

function collectExports(root, files) {
  const errors = []
  const byName = new Map()
  let exportCount = 0
  for (const rel of files) {
    let text
    try {
      text = readFileSync(join(root, rel), 'utf8')
    } catch (err) {
      errors.push(`could not read ${rel}: ${err.message}`)
      continue
    }
    const unsupported = (line, index) =>
      errors.push(
        `${rel}:${index + 1} uses an export form this lane does not parse (${line.trim()}) — extend EXPORT_RE, or the names it declares escape the repeat count`,
      )
    // A byte-order mark ahead of a first-line `export const` would otherwise hide that line from EXPORT_RE.
    const body = text.startsWith(BOM) ? text.slice(BOM.length) : text
    body.split('\n').forEach((line, index) => {
      const named = EXPORT_RE.exec(line)
      if (named) {
        exportCount++
        if (!byName.has(named[1])) byName.set(named[1], new Set())
        byName.get(named[1]).add(rel)
        if (MULTI_DECLARATOR_RE.test(line)) unsupported(line, index)
      } else if (UNSUPPORTED_EXPORT_RE.test(line)) {
        unsupported(line, index)
      }
    })
  }
  if (files.length > 0 && exportCount === 0)
    errors.push(
      `parsed 0 exports from ${files.length} behavior file(s) — every one carries at least one \`export const\`, so zero means EXPORT_RE no longer matches the files`,
    )
  return { byName, errors, exportCount }
}

const unallowedProblem = (name, files) => ({
  files,
  kind: 'unallowed',
  message:
    `"${name}" is exported by ${files.length} behavior files (limit ${MAX_FILES}): ${files.join(', ')} — consolidate it to one home per ` +
    `.claude/rules/storybook.md § A shared mechanism is pinned once, or add ["${name}", ${files.length}, reason] to ALLOWED in ${SCRIPT_REL} with the ` +
    'reason (naming the home it routes into, or why the repeat is not a copied mechanism).',
  name,
})

const grownProblem = (name, files, recorded) => ({
  files,
  kind: 'grown',
  message:
    `"${name}" is exported by ${files.length} behavior files; ALLOWED records ${recorded}: ${files.join(', ')} — if each new file's arm is legitimate ` +
    `(its own component, or a wiring arm into the home the entry names) raise the recorded count to ${files.length} in ${SCRIPT_REL}; if it copies a ` +
    "shared mechanism's arm, keep the arm at its home (.claude/rules/storybook.md § A shared mechanism is pinned once) and delete the copy.",
  name,
})

const shrunkProblem = (name, files, recorded) => ({
  files,
  kind: 'shrunk',
  message: `"${name}" dropped from ${recorded} to ${files.length} behavior files — lower its recorded count to ${files.length} in ${SCRIPT_REL}: ${files.join(', ')}`,
  name,
})

const staleProblem = (name, files) => ({
  files,
  kind: 'stale',
  message:
    files.length === 0
      ? `ALLOWED lists "${name}", but no behavior file exports it any more — remove its entry from ${SCRIPT_REL}.`
      : `ALLOWED lists "${name}", but only ${files[0]} exports it now — remove its entry from ${SCRIPT_REL}.`,
  name,
})

function check({ root, allowed }) {
  const collected = collectBehaviorFiles(root)
  if (collected.errors.length > 0)
    return { errors: collected.errors, exportCount: 0, files: [], problems: [], repeats: [] }
  const { byName, errors, exportCount } = collectExports(root, collected.files)
  if (errors.length > 0)
    return { errors, exportCount, files: collected.files, problems: [], repeats: [] }

  const problems = []
  const repeats = []
  for (const [name, fileSet] of byName) {
    if (fileSet.size <= MAX_FILES) continue
    const files = [...fileSet].sort()
    const entry = allowed.get(name)
    repeats.push({ files, name, reason: entry?.reason, recorded: entry?.files })
    if (!entry) problems.push(unallowedProblem(name, files))
    else if (files.length > entry.files) problems.push(grownProblem(name, files, entry.files))
    else if (files.length < entry.files) problems.push(shrunkProblem(name, files, entry.files))
  }
  for (const name of allowed.keys()) {
    const files = [...(byName.get(name) ?? [])].sort()
    if (files.length > MAX_FILES) continue
    problems.push(staleProblem(name, files))
  }
  problems.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  repeats.sort((a, b) => b.files.length - a.files.length || (a.name < b.name ? -1 : 1))
  return { errors, exportCount, files: collected.files, problems, repeats }
}

function exitCodeFor(result) {
  if (result.errors.length > 0) return 1
  if (result.problems.length > 0) return 1
  return 0
}

const repeatLine = ({ files, name, reason: entryReason, recorded }) =>
  `${name}  (${files.length} files, recorded ${recorded ?? 'none'})  ${entryReason ? `${entryReason.category}: ${entryReason.text}` : 'unallowed'}`

function listLines(result) {
  const lines = []
  for (const repeat of result.repeats) {
    lines.push(repeatLine(repeat))
    for (const file of repeat.files) lines.push(`    ${file}`)
  }
  for (const problem of result.problems.filter((p) => p.kind === 'stale'))
    lines.push(`${problem.name}  stale  ${problem.message}`)
  return lines
}

function summaryLine(result) {
  const breakdown = new Map()
  for (const { reason: entryReason } of result.repeats) {
    const category = entryReason?.category ?? 'unallowed'
    breakdown.set(category, (breakdown.get(category) ?? 0) + 1)
  }
  return (
    `✓ ${CHECK_NAME}: ${result.exportCount} export(s) across ${result.files.length} behavior file(s); ${result.repeats.length} repeated name(s), all at their ` +
    `recorded count (${[...breakdown].map(([category, count]) => `${count} ${category}`).join(', ')}); \`${LIST_COMMAND}\` audits them`
  )
}

function failureLines(result) {
  if (result.errors.length > 0)
    return [`✗ ${CHECK_NAME}: could not run:`, ...result.errors.map((error) => `    ${error}`)]
  return [
    `✗ ${CHECK_NAME}:`,
    ...result.problems.map(({ message }) => `    ${message}`),
    `    audit every entry's recorded and actual count: ${LIST_COMMAND}`,
  ]
}

const USAGE = [
  `usage: node ${SCRIPT_REL} [--self-test | --list]`,
  '  (no argument)  gate: fail on a story export name repeated across behavior files without an ALLOWED entry at its recorded count',
  '  --list         audit: every name in 2+ behavior files, its recorded and actual count, its files, and its reason or `unallowed`',
  '  --self-test    negative control: assert the lane flags known-bad fixtures',
].join('\n')

// Everything the CLI decides, returned instead of printed, so --self-test pins the exit code and every message without spawning a child process.
function run({ args, root, entries }) {
  if (args.length > 1 || args.some((arg) => arg !== '--list'))
    return {
      code: 1,
      err: [`✗ ${CHECK_NAME}: unrecognized argument(s): ${args.join(' ')}`, USAGE],
      out: [],
    }
  const { allowed, errors: allowedErrors } = buildAllowed(entries, root)
  if (allowedErrors.length > 0)
    return {
      code: 1,
      err: [
        `✗ ${CHECK_NAME}: ALLOWED in ${SCRIPT_REL} is malformed:`,
        ...allowedErrors.map((error) => `    ${error}`),
      ],
      out: [],
    }
  const result = check({ allowed, root })
  if (result.errors.length === 0 && args[0] === '--list')
    return { code: 0, err: [], out: listLines(result) }
  const code = exitCodeFor(result)
  if (code === 0) return { code, err: [], out: [summaryLine(result)] }
  return { code, err: failureLines(result), out: [] }
}

function selfTest() {
  const scratch = join(ROOT, 'tmp')
  mkdirSync(scratch, { recursive: true })
  const dir = mkdtempSync(join(scratch, 'check-story-export-repeats-selftest-'))
  const cleanup = () => rmSync(dir, { force: true, recursive: true })
  const onSignal = () => {
    cleanup()
    process.exit(130)
  }
  process.once('SIGINT', onSignal)
  process.once('SIGTERM', onSignal)
  try {
    const failures = []
    let arms = 0
    const arm = (condition, message) => {
      arms++
      if (!condition) failures.push(message)
    }
    const onlyError = (label, errors, snippet) =>
      arm(
        errors.length === 1 && errors[0].includes(snippet),
        `${label}: expected exactly one error containing "${snippet}", got ${JSON.stringify(errors)}`,
      )
    const scenario = (name, fixtures, parents = WORKSPACE_PARENTS) => {
      const root = join(dir, name)
      for (const parent of parents) mkdirSync(join(root, parent), { recursive: true })
      for (const [rel, content] of Object.entries(fixtures)) {
        mkdirSync(dirname(join(root, rel)), { recursive: true })
        writeFileSync(join(root, rel), content)
      }
      return root
    }
    const story = (...lines) => ['export default meta', ...lines, ''].join('\n')
    const declare = (...names) => names.map((name) => `export const ${name}: Story = {}`)
    const HOME = 'packages/app/src/a/Home.test.ts'
    const ALPHA = 'packages/app/src/a/Alpha.behavior.stories.tsx'
    const BETA = 'packages/app/src/b/Beta.behavior.stories.tsx'
    const GAMMA = 'packages/form/src/c/Gamma.behavior.stories.tsx'
    const DELTA = 'packages/ui/test/Delta.behavior.stories.tsx'
    const COVERAGE = 'packages/app/src/c/coverage/Cov.behavior.stories.tsx'
    const TS_FILE = 'packages/ui/src/U.behavior.stories.ts'
    const JSX_FILE = 'packages/app/src/j/J.behavior.stories.jsx'
    const JS_FILE = 'packages/app/src/j/K.behavior.stories.js'
    const wired = reason('wiring arm', 'fixture', [HOME])

    const main = scenario('main', {
      [HOME]: 'export {}\n',
      [ALPHA]: story(
        ...declare('Shared', 'Twice', 'Twice', 'Hidden', 'StaleOne', 'FromTestDir', 'Grown'),
        ...declare('Shrunk', 'Exact', 'FromCoverageDir', 'FromTsFile', 'FromJsxFile', 'FromJsFile'),
      ),
      [BETA]: story(
        ...declare('Shared', 'Exact', 'Grown', 'Shrunk'),
        '  export const Hidden: Story = {}',
      ),
      [GAMMA]: story(...declare('Grown', 'Shrunk', 'NonBehaviorRepeat')),
      [DELTA]: story(...declare('FromTestDir')),
      [COVERAGE]: story(...declare('FromCoverageDir')),
      [TS_FILE]: story(...declare('FromTsFile')),
      [JSX_FILE]: story(...declare('FromJsxFile')),
      [JS_FILE]: story(...declare('FromJsFile')),
      'packages/app/lib/Outside.behavior.stories.tsx': story(...declare('Shared')),
      'packages/app/src/a/Alpha.stories.tsx': story(...declare('NonBehaviorRepeat')),
      'packages/app/src/node_modules/dep/Skipped.behavior.stories.tsx': story(...declare('Shared')),
    })
    const mainEntries = [
      ['Exact', 2, wired],
      ['Grown', 2, wired],
      ['Shrunk', 4, wired],
      ['StaleOne', 2, wired],
      ['StaleNone', 2, wired],
    ]
    const built = buildAllowed(mainEntries, main)
    arm(
      built.errors.length === 0,
      `allowlist build errors on a clean list: ${built.errors.join('; ')}`,
    )
    const result = check({ allowed: built.allowed, root: main })
    arm(result.errors.length === 0, `scan errors on the main fixture: ${result.errors.join('; ')}`)

    const actual = result.problems.map((p) => `${p.kind}:${p.name}:${p.files.join(',')}`).sort()
    const expected = [
      `unallowed:Shared:${ALPHA},${BETA}`,
      `unallowed:FromTestDir:${ALPHA},${DELTA}`,
      `unallowed:FromCoverageDir:${ALPHA},${COVERAGE}`,
      `unallowed:FromTsFile:${ALPHA},${TS_FILE}`,
      `unallowed:FromJsxFile:${ALPHA},${JSX_FILE}`,
      `unallowed:FromJsFile:${ALPHA},${JS_FILE}`,
      `grown:Grown:${ALPHA},${BETA},${GAMMA}`,
      `shrunk:Shrunk:${ALPHA},${BETA},${GAMMA}`,
      `stale:StaleNone:`,
      `stale:StaleOne:${ALPHA}`,
    ].sort()
    for (const entry of expected)
      arm(actual.includes(entry), `expected a finding, not reported: ${entry}`)
    for (const entry of actual)
      arm(expected.includes(entry), `reported but should be clean: ${entry}`)

    const walked = [ALPHA, BETA, GAMMA, DELTA, COVERAGE, TS_FILE, JSX_FILE, JS_FILE].sort()
    arm(
      JSON.stringify(result.files) === JSON.stringify(walked),
      `walked ${JSON.stringify(result.files)}, expected ${JSON.stringify(walked)} — the collector skipped or admitted the wrong files`,
    )

    const problemOf = (kind, name) =>
      result.problems.find((p) => p.kind === kind && p.name === name)
    const grown = problemOf('grown', 'Grown')
    arm(
      grown?.message.includes('"Grown" is exported by 3 behavior files; ALLOWED records 2') &&
        [ALPHA, BETA, GAMMA].every((file) => grown.message.includes(file)),
      'the growth finding does not state both counts and name every file',
    )
    const shrunk = problemOf('shrunk', 'Shrunk')
    arm(
      shrunk?.message.includes(
        '"Shrunk" dropped from 4 to 3 behavior files — lower its recorded count to 3',
      ) && [ALPHA, BETA, GAMMA].every((file) => shrunk.message.includes(file)),
      'the shrink finding does not state both counts and name every file',
    )
    const unallowed = problemOf('unallowed', 'Shared')
    arm(
      unallowed?.message.includes(ALPHA) && unallowed.message.includes(BETA),
      'the unallowed finding does not name both files',
    )
    arm(
      problemOf('stale', 'StaleOne')?.message.includes(ALPHA) &&
        problemOf('stale', 'StaleNone')?.message.includes('no behavior file exports it any more'),
      'a stale finding does not name its surviving file or say none remains',
    )

    const lineOf = (name) => repeatLine(result.repeats.find((repeat) => repeat.name === name))
    arm(
      lineOf('Exact').includes('(2 files, recorded 2)'),
      '--list does not show an exact name at its recorded count',
    )
    arm(
      lineOf('Grown').includes('(3 files, recorded 2)'),
      '--list does not show actual against recorded count',
    )
    arm(lineOf('Shared').includes('unallowed'), '--list does not mark an unallowed name')

    const red = run({ args: [], entries: mainEntries, root: main })
    arm(
      red.code === 1 &&
        red.out.length === 0 &&
        red.err.join('\n').includes('"Grown" is exported by 3 behavior files') &&
        red.err.join('\n').includes(LIST_COMMAND),
      'a red run did not exit 1 with the findings and the runnable audit command',
    )
    const listed = run({ args: ['--list'], entries: mainEntries, root: main })
    arm(
      listed.code === 0 &&
        listed.err.length === 0 &&
        listed.out.some((line) => line.includes('(3 files, recorded 2)')),
      '--list did not exit 0 listing recorded against actual counts',
    )
    arm(
      listed.out.some((line) => line.startsWith('StaleOne  stale  ')) &&
        listed.out.some((line) => line.startsWith('StaleNone  stale  ')),
      '--list does not report a stale entry',
    )
    const green = run({
      args: [],
      entries: [['Exact', 2, wired]],
      root: scenario('green', {
        [HOME]: 'export {}\n',
        [ALPHA]: story(...declare('Exact')),
        [BETA]: story(...declare('Exact')),
      }),
    })
    arm(
      green.code === 0 &&
        green.err.length === 0 &&
        green.out.length === 1 &&
        green.out[0].startsWith('✓') &&
        green.out[0].includes(LIST_COMMAND),
      'a clean run did not exit 0 with one summary line naming the runnable audit command',
    )
    const unknownFlag = run({ args: ['--bogus'], entries: mainEntries, root: main })
    arm(
      unknownFlag.code === 1 && unknownFlag.err[0].includes('unrecognized argument(s): --bogus'),
      'an unknown argument was not rejected',
    )
    const twoFlags = run({ args: ['--list', '--list'], entries: mainEntries, root: main })
    arm(
      twoFlags.code === 1 && twoFlags.err[0].includes('unrecognized argument(s)'),
      'two arguments were not rejected',
    )
    const malformed = run({
      args: [],
      entries: [
        ['Twin', 2, wired],
        ['Twin', 2, wired],
      ],
      root: main,
    })
    arm(
      malformed.code === 1 && malformed.err[0].includes('is malformed'),
      'a malformed ALLOWED did not stop the run',
    )
    const unrunnable = run({
      args: [],
      entries: [['Exact', 2, reason('per-component vocabulary', 'fixture')]],
      root: scenario('unrunnable', { 'packages/app/lib/x.ts': 'export {}\n' }),
    })
    arm(
      unrunnable.code === 1 && unrunnable.err[0].includes('could not run'),
      'a tree the walk cannot read did not exit 1 as could-not-run',
    )

    arm(exitCodeFor({ errors: [], problems: [] }) === 0, 'a clean result did not exit 0')
    arm(exitCodeFor({ errors: [], problems: [{}] }) === 1, 'a result with findings did not exit 1')
    arm(
      exitCodeFor({ errors: ['x'], problems: [] }) === 1,
      'a result with scan errors did not exit 1',
    )

    const missingParent = check({
      allowed: new Map(),
      root: scenario('missing-parent', { 'README.md': 'x\n' }, []),
    }).errors
    arm(
      missingParent.some((error) =>
        error.includes('configured workspace directory is missing: packages/'),
      ),
      `a missing packages/ directory was not reported: ${JSON.stringify(missingParent)}`,
    )
    onlyError(
      'workspace parents with no src or test directory',
      check({
        allowed: new Map(),
        root: scenario('no-source-roots', { 'packages/app/lib/x.ts': 'export {}\n' }),
      }).errors,
      'directory exists — the walk reached nothing',
    )
    onlyError(
      'a source directory with no behavior file',
      check({
        allowed: new Map(),
        root: scenario('no-files', {
          'packages/app/src/a/Plain.stories.tsx': story(...declare('A')),
        }),
      }).errors,
      'found 0 *.behavior.stories.* files',
    )
    onlyError(
      'behavior files that declare nothing',
      check({
        allowed: new Map(),
        root: scenario('no-exports', { [ALPHA]: 'export default meta\n' }),
      }).errors,
      'parsed 0 exports from 1 behavior file(s)',
    )
    arm(
      collectExports(main, ['gone.behavior.stories.tsx']).errors.some((error) =>
        error.startsWith('could not read gone.behavior.stories.tsx'),
      ),
      'an unreadable behavior file was not reported',
    )

    const UNSUPPORTED_FORMS = [
      'export { Foo }',
      'export * from "./x"',
      'export function foo() {}',
      'export async function foo() {}',
      'export let a = 1',
      'export var a = 1',
      'export class A {}',
      'export enum E {}',
      'export const [a] = list',
      'export const { a } = obj',
      'export',
      'export const A: Story = {},',
    ]
    UNSUPPORTED_FORMS.forEach((line, index) => {
      onlyError(
        `the export form \`${line}\``,
        check({
          allowed: new Map(),
          root: scenario(`unsupported-${index}`, { [ALPHA]: story(line, ...declare('Bar')) }),
        }).errors,
        `${ALPHA}:2 uses an export form this lane does not parse (${line})`,
      )
    })
    const bom = check({
      allowed: new Map(),
      root: scenario('bom', {
        [ALPHA]: `${BOM}export const BomShared: Story = {}\nexport default meta\n`,
        [BETA]: story(...declare('BomShared')),
      }),
    })
    arm(
      bom.errors.length === 0 &&
        bom.problems.length === 1 &&
        bom.problems[0].kind === 'unallowed' &&
        bom.problems[0].name === 'BomShared',
      'a byte-order mark ahead of a first-line export hid the name from the count',
    )

    const okReason = reason('wiring arm', 'x', [HOME])
    const buildErrors = (entries) => buildAllowed(entries, main).errors
    arm(buildErrors([['A', 2, okReason]]).length === 0, 'a valid ALLOWED entry was rejected')
    arm(
      buildErrors([['A', 2, reason('per-component vocabulary', 'x')]]).length === 0,
      'a non-wiring entry with no home was rejected',
    )
    onlyError(
      'an empty reason',
      buildErrors([['A', 2, reason('wiring arm', '  ', [HOME])]]),
      'ALLOWED entry "A" has no reason',
    )
    onlyError(
      'a missing reason',
      buildErrors([['A', 2, undefined]]),
      'ALLOWED entry "A" has no reason',
    )
    onlyError(
      'a duplicated name',
      buildErrors([
        ['A', 2, okReason],
        ['A', 3, okReason],
      ]),
      'ALLOWED lists "A" twice',
    )
    onlyError(
      'a count at the limit',
      buildErrors([['A', MAX_FILES, okReason]]),
      `records ${MAX_FILES} file(s)`,
    )
    onlyError('a non-integer count', buildErrors([['A', '2', okReason]]), 'records 2 file(s)')
    onlyError(
      'a category outside the fixed set',
      buildErrors([['A', 2, reason('because', 'x', [HOME])]]),
      'has category "because"',
    )
    onlyError(
      'a home that does not exist',
      buildErrors([['A', 2, reason('wiring arm', 'x', ['packages/app/src/gone.test.ts'])]]),
      'names home packages/app/src/gone.test.ts, which does not exist',
    )
    onlyError(
      'a wiring arm with no home',
      buildErrors([['A', 2, reason('wiring arm', 'x', [])]]),
      'is a wiring arm but names no home',
    )

    for (const failure of failures) console.error(`✗ ${failure}`)
    if (failures.length > 0) {
      console.error(`✗ self-test FAILED — ${SCRIPT_REL} does not detect what it claims to`)
      return 1
    }
    console.log(
      `✓ ${CHECK_NAME}: self-test passed — ${arms} arms over ${result.files.length} fixture behavior file(s) and ${expected.length} expected finding(s)`,
    )
    return 0
  } finally {
    process.removeListener('SIGINT', onSignal)
    process.removeListener('SIGTERM', onSignal)
    cleanup()
  }
}

const args = process.argv.slice(2)
const outcome =
  args.length === 1 && args[0] === '--self-test'
    ? { code: selfTest(), err: [], out: [] }
    : run({ args, entries: ALLOWED_ENTRIES, root: ROOT })
for (const line of outcome.out) console.log(line)
for (const line of outcome.err) console.error(line)
process.exit(outcome.code)
