#!/usr/bin/env node
// Type checking, Vitest and Storybook all resolve the packages through the `@alienfast/source` condition into src, with bundler resolution, and
// check-exports and check-pack only prove that manifest targets exist. Nothing else loads a built module the way a host does, so a dist import Node's ESM
// resolver refuses (an extensionless subpath into a package with no exports map, a relative import without its extension, an undeclared package) passes
// every other gate and fails in the host at load time. This resolves every import in every shipped dist module with Node's own resolver and the default
// conditions, and also fails:
//  - a bare import of a package that is neither the package itself nor one of its dependencies or peers (it resolves here only through the workspace);
//  - a module that reaches an optional peer, directly or through any chain of imports across the packages, without being listed in OPT_IN: a host that
//    does not install the peer cannot load it. A dynamic import counts, since a host's bundler resolves a string-literal one at build time even if it never
//    runs.
//
// It reads dist, so it runs after the build (`pnpm build` runs it). `--self-test` runs the same check over fixture packages written under tmp/.

import { spawnSync } from 'node:child_process'
import {
  globSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { isBuiltin } from 'node:module'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { init, parse } from 'es-module-lexer'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SCRIPT_REL = 'scripts/checks/check-dist-imports.mjs'
const FLAG = '--experimental-import-meta-resolve'

// Modules a host opts into by importing them: only these may reach an optional peer. Paths are relative to the package's dist; one ending in `/` covers the
// whole directory.
const OPT_IN = {
  '@alienfast/form': ['StorybookFormSpy.js', 'test/'],
  '@alienfast/ui': ['test/'],
}

const args = process.argv.slice(2)

// Without the flag Node ignores import.meta.resolve's parent argument and silently resolves against this script, so re-run with it.
if (import.meta.resolve('./probe.js', 'file:///probe/parent.js') !== 'file:///probe/probe.js') {
  if (process.execArgv.includes(FLAG)) {
    console.error(
      `✗ ${SCRIPT_REL}: import.meta.resolve ignores its parent argument even with ${FLAG}`,
    )
    process.exit(1)
  }
  const { status } = spawnSync(
    process.execPath,
    [...process.execArgv, FLAG, fileURLToPath(import.meta.url), ...args],
    { stdio: 'inherit' },
  )
  process.exit(status ?? 1)
}

await init

const packageName = (spec) => spec.split('/', spec.startsWith('@') ? 2 : 1).join('/')
const isBare = (spec) => !/^[./#]/u.test(spec) && !/^[a-z][a-z0-9+.-]*:/iu.test(spec)
const isOptedIn = (entries, rel) =>
  entries.some((entry) => (entry.endsWith('/') ? rel.startsWith(entry) : rel === entry))

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return walk(full)
    return /\.m?js$/u.test(entry.name) ? [full] : []
  })

// import.meta.resolve returns a URL for a missing file inside a package it found, such as an extensionless subpath into a package with no exports map.
const resolveImport = (spec, parentUrl) => {
  try {
    const url = import.meta.resolve(spec, parentUrl)
    const missing =
      url.startsWith('file:') && !statSync(fileURLToPath(url), { throwIfNoEntry: false })?.isFile()
    return missing ? { error: 'no such file' } : { url }
  } catch (error) {
    return { error: error.code ?? error.message }
  }
}

function checkDist(root, optIn) {
  const problems = []
  const report = (kind, where, detail) => problems.push({ detail, kind, where })
  const modules = new Map()
  const scanned = new Set()

  for (const manifestPath of globSync('packages/*/package.json', { cwd: root }).sort()) {
    const manifest = JSON.parse(readFileSync(join(root, manifestPath), 'utf8'))
    if (!manifest.files?.includes('dist')) continue
    const dist = join(root, dirname(manifestPath), 'dist')
    if (!statSync(dist, { throwIfNoEntry: false })?.isDirectory()) {
      report('no-dist', manifest.name, 'ships dist/ but has none: run `pnpm build` first')
      continue
    }
    scanned.add(manifest.name)
    const declared = new Set([
      manifest.name,
      ...['dependencies', 'peerDependencies', 'optionalDependencies'].flatMap((field) =>
        Object.keys(manifest[field] ?? {}),
      ),
    ])
    const optionalPeers = new Set(
      Object.keys(manifest.peerDependenciesMeta ?? {}).filter(
        (name) => manifest.peerDependenciesMeta[name].optional,
      ),
    )
    for (const file of walk(dist)) {
      modules.set(file, {
        declared,
        optionalPeers,
        pkg: manifest.name,
        rel: relative(dist, file),
      })
    }
  }

  const importers = new Map()
  const reachesPeer = new Map()
  let importCount = 0

  for (const [file, module] of modules) {
    const where = `${module.pkg} dist/${module.rel}`
    const [imports] = parse(readFileSync(file, 'utf8'), file)
    for (const { n: spec, d } of imports) {
      if (d === -2) continue
      importCount++
      if (spec === undefined) {
        report(
          'computed-dynamic',
          where,
          'a dynamic import with a computed specifier cannot be checked',
        )
        continue
      }
      if (isBuiltin(spec)) continue
      const bare = isBare(spec)
      if (bare && !module.declared.has(packageName(spec))) {
        report(
          'undeclared',
          where,
          `imports '${spec}', which is not ${module.pkg} itself, a dependency or a peer`,
        )
      }
      const { url, error } = resolveImport(spec, pathToFileURL(file).href)
      if (error) {
        report('unresolved', where, `imports '${spec}', which Node does not resolve (${error})`)
        continue
      }
      if (bare && module.optionalPeers.has(packageName(spec)) && !reachesPeer.has(file))
        reachesPeer.set(file, { spec })
      const target = url.startsWith('file:') ? fileURLToPath(url) : undefined
      if (target && modules.has(target)) {
        if (!importers.has(target)) importers.set(target, [])
        importers.get(target).push(file)
      }
    }
  }

  const queue = [...reachesPeer.keys()]
  while (queue.length > 0) {
    const file = queue.shift()
    for (const importer of importers.get(file) ?? []) {
      if (reachesPeer.has(importer)) continue
      reachesPeer.set(importer, { via: file })
      queue.push(importer)
    }
  }

  const describe = (file) => `${modules.get(file).pkg} dist/${modules.get(file).rel}`
  for (const file of reachesPeer.keys()) {
    const { pkg, rel } = modules.get(file)
    if (isOptedIn(optIn[pkg] ?? [], rel)) continue
    const chain = []
    for (let step = file; step; step = reachesPeer.get(step).via) {
      chain.push(describe(step))
      if (!reachesPeer.get(step).via) chain.push(`'${reachesPeer.get(step).spec}'`)
    }
    report(
      'optional-peer',
      describe(file),
      `reaches an optional peer (${chain.join(' -> ')}), and is not in OPT_IN in ${SCRIPT_REL}`,
    )
  }

  for (const [pkg, entries] of Object.entries(optIn)) {
    for (const entry of entries) {
      const matched = [...modules.values()].some(
        (module) => module.pkg === pkg && isOptedIn([entry], module.rel),
      )
      if (!scanned.has(pkg) || !matched)
        report('stale-opt-in', `${pkg} ${entry}`, `OPT_IN in ${SCRIPT_REL} names no dist module`)
    }
  }

  return { importCount, moduleCount: modules.size, problems }
}

const fixtureBase = () => ({
  'node_modules/fixture-dep/index.js': 'export default 1\n',
  'node_modules/fixture-dep/internal.js': 'export default 1\n',
  'node_modules/fixture-dep/package.json': {
    exports: { '.': './index.js', './sub': './sub.js' },
    name: 'fixture-dep',
    type: 'module',
  },
  'node_modules/fixture-dep/sub.js': 'export default 1\n',
  'node_modules/fixture-noexports/package.json': { name: 'fixture-noexports', type: 'module' },
  'node_modules/fixture-noexports/plugin/x.js': 'export default 1\n',
  'node_modules/fixture-optional/index.js': 'export default 1\n',
  'node_modules/fixture-optional/package.json': {
    exports: { '.': './index.js', './test': './test.js' },
    name: 'fixture-optional',
    type: 'module',
  },
  'node_modules/fixture-optional/test.js': 'export default 1\n',
  'node_modules/fixture-undeclared/index.js': 'export default 1\n',
  'node_modules/fixture-undeclared/package.json': {
    exports: './index.js',
    name: 'fixture-undeclared',
    type: 'module',
  },
  'packages/a/dist/bin/run.js': "#!/usr/bin/env node\nimport '../util.js'\n",
  'packages/a/dist/ok.js': [
    "import { readFileSync } from 'node:fs'",
    "import path from 'path'",
    "import dep from 'fixture-dep'",
    "import sub from 'fixture-dep/sub'",
    "import x from 'fixture-noexports/plugin/x.js'",
    "import b from 'fixture-b/b'",
    "import self from 'fixture-a/util'",
    "import { y } from './util.js'",
    "export * from './util.js'",
    'console.log(import.meta.url)',
    "export const lazy = () => import('./util.js')",
    '',
  ].join('\n'),
  'packages/a/dist/Spy.js': "import opt from 'fixture-optional'\nexport default opt\n",
  'packages/a/dist/test/helper.js':
    "import 'fixture-optional/test'\nimport './inner.js'\nimport '../Spy.js'\n",
  'packages/a/dist/test/inner.js': "import 'fixture-optional'\n",
  'packages/a/dist/util.js': 'export const y = 1\n',
  'packages/a/package.json': {
    dependencies: { 'fixture-b': '1', 'fixture-dep': '1', 'fixture-noexports': '1' },
    exports: { './*': './dist/*.js' },
    files: ['dist'],
    name: 'fixture-a',
    peerDependencies: { 'fixture-optional': '1' },
    peerDependenciesMeta: { 'fixture-optional': { optional: true } },
    type: 'module',
  },
  'packages/b/dist/b.js': "import 'fixture-dep'\n",
  'packages/b/dist/test/t.js': "import 'fixture-optional'\n",
  'packages/b/package.json': {
    dependencies: { 'fixture-dep': '1' },
    exports: { './*': './dist/*.js' },
    files: ['dist'],
    name: 'fixture-b',
    peerDependencies: { 'fixture-optional': '1' },
    peerDependenciesMeta: { 'fixture-optional': { optional: true } },
    type: 'module',
  },
  'packages/rules/package.json': { files: ['rules'], name: 'fixture-rules' },
})

const fixtureOptIn = () => ({ 'fixture-a': ['test/', 'Spy.js'], 'fixture-b': ['test/'] })

const SELF_TEST_CASES = [
  { expect: [], name: 'healthy packages pass' },
  {
    expect: ['unresolved fixture-a dist/bad.js'],
    files: { 'packages/a/dist/bad.js': "import './util'\n" },
    name: 'a relative import without its extension',
  },
  {
    expect: ['unresolved fixture-a dist/bad.js'],
    files: { 'packages/a/dist/bad.js': "import 'fixture-noexports/plugin/x'\n" },
    name: 'an extensionless subpath into a package with no exports map',
  },
  {
    expect: ['unresolved fixture-a dist/bad.js'],
    files: { 'packages/a/dist/bad.js': "import 'fixture-dep/internal.js'\n" },
    name: 'a subpath the dependency does not export',
  },
  {
    expect: ['unresolved fixture-a dist/bad.js'],
    files: { 'packages/a/dist/bad.js': "export const load = () => import('./missing.js')\n" },
    name: 'a string-literal dynamic import that does not resolve',
  },
  {
    expect: ['unresolved fixture-a dist/bad.js'],
    files: { 'packages/a/dist/bad.js': "export { y } from './missing.js'\n" },
    name: 'a re-export from a missing module',
  },
  {
    expect: ['undeclared fixture-a dist/bad.js'],
    files: { 'packages/a/dist/bad.js': "import 'fixture-undeclared'\n" },
    name: 'an installed package that is not declared',
  },
  {
    expect: ['computed-dynamic fixture-a dist/bad.js'],
    files: { 'packages/a/dist/bad.js': 'export const load = (name) => import(name)\n' },
    name: 'a dynamic import with a computed specifier',
  },
  {
    expect: ['optional-peer fixture-a dist/leak.js'],
    files: { 'packages/a/dist/leak.js': "import 'fixture-optional'\n" },
    name: 'a module outside OPT_IN importing an optional peer',
  },
  {
    expect: ['optional-peer fixture-a dist/leak.js', 'optional-peer fixture-a dist/util2.js'],
    files: {
      'packages/a/dist/leak.js': "import './util2.js'\n",
      'packages/a/dist/util2.js': "import './Spy.js'\n",
    },
    name: 'every module on a chain to an opted-in module that imports an optional peer',
  },
  {
    expect: ['optional-peer fixture-a dist/leak.js'],
    files: { 'packages/a/dist/leak.js': "import 'fixture-b/test/t'\n" },
    name: 'a module reaching an optional peer through another package',
  },
  {
    expect: ['stale-opt-in fixture-a Gone.js', 'stale-opt-in fixture-gone x.js'],
    name: 'an OPT_IN entry that names no module',
    optIn: {
      ...fixtureOptIn(),
      'fixture-a': ['test/', 'Spy.js', 'Gone.js'],
      'fixture-gone': ['x.js'],
    },
  },
  {
    expect: ['no-dist fixture-c'],
    files: { 'packages/c/package.json': { files: ['dist'], name: 'fixture-c' } },
    name: 'a package that ships dist/ without one',
  },
]

const writeFixture = (dir, files) => {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), typeof content === 'string' ? content : JSON.stringify(content))
  }
  symlinkSync('../packages/b', join(dir, 'node_modules/fixture-b'))
}

function selfTest() {
  mkdirSync(join(ROOT, 'tmp'), { recursive: true })
  const failures = []
  for (const testCase of SELF_TEST_CASES) {
    const dir = mkdtempSync(join(ROOT, 'tmp', 'check-dist-imports-'))
    try {
      writeFixture(dir, { ...fixtureBase(), ...testCase.files })
      const { problems } = checkDist(dir, testCase.optIn ?? fixtureOptIn())
      const actual = problems.map(({ kind, where }) => `${kind} ${where}`).sort()
      if (JSON.stringify(actual) !== JSON.stringify([...testCase.expect].sort())) {
        const detail = problems.map(({ kind, where, detail: text }) => `${kind} ${where}: ${text}`)
        failures.push(
          `  ${testCase.name}: expected ${JSON.stringify(testCase.expect)}, got ${JSON.stringify(detail)}`,
        )
      }
    } finally {
      rmSync(dir, { force: true, recursive: true })
    }
  }
  if (failures.length > 0) {
    console.error(
      `✗ check-dist-imports self-test FAILED — ${SCRIPT_REL} does not behave as it claims to:`,
    )
    for (const failure of failures) console.error(failure)
    return 1
  }
  console.log(`✓ check-dist-imports self-test: ${SELF_TEST_CASES.length} fixtures passed`)
  return 0
}

const USAGE = [
  `usage: node ${SCRIPT_REL} [--self-test]`,
  '',
  '  --self-test    assert the check passes healthy fixture packages and flags broken ones',
].join('\n')

const unknown = args.filter((arg) => arg !== '--self-test')
if (unknown.length > 0) {
  console.error(`✗ unrecognized argument(s): ${unknown.join(' ')}`)
  console.error(USAGE)
  process.exit(1)
}

if (args.includes('--self-test')) process.exit(selfTest())

const { problems, importCount, moduleCount } = checkDist(ROOT, OPT_IN)
if (problems.length > 0) {
  console.error('✗ dist imports: a host loading these modules would fail')
  for (const { where, detail } of problems) console.error(`  ${where}: ${detail}`)
  process.exit(1)
}
console.log(
  `✓ dist imports: ${importCount} imports in ${moduleCount} modules resolve, and optional peers are reached only from OPT_IN modules`,
)
