// A release publishes every package at one version, and a tarball that is wrong (a manifest target that was not shipped, a `workspace:` range, no license)
// is only discovered by the consumer who installs it. This packs each published package through its `prepack` and `postpack` scripts, as a release does,
// and reads the result. It needs a build first, since the tarballs ship `dist`.

import { execFileSync } from 'node:child_process'
import { existsSync, globSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'

const SOURCE = '@alienfast/source'
const OUT = resolve('tmp/check-pack')
const repositoryUrl = `git+${JSON.parse(readFileSync('package.json', 'utf8')).repository}.git`
const problems = []

rmSync(OUT, { force: true, recursive: true })

for (const manifestPath of globSync('packages/*/package.json').sort()) {
  const dir = dirname(manifestPath)
  const before = readFileSync(manifestPath, 'utf8')
  if (JSON.parse(before).private) continue
  const report = (problem) => problems.push(`${manifestPath}: ${problem}`)

  const destination = join(OUT, basename(dir))
  mkdirSync(destination, { recursive: true })
  execFileSync('pnpm', ['pack', '--pack-destination', destination], { cwd: dir, stdio: 'pipe' })
  const tarball = readdirSync(destination).find((file) => file.endsWith('.tgz'))
  execFileSync('tar', ['-xzf', join(destination, tarball), '-C', destination])
  const packed = join(destination, 'package')
  const manifest = JSON.parse(readFileSync(join(packed, 'package.json'), 'utf8'))

  if (readFileSync(manifestPath, 'utf8') !== before) report('packing left the manifest changed')
  if (existsSync(join(dir, 'LICENSE'))) report('packing left a LICENSE copy behind')
  if (!existsSync(join(packed, 'LICENSE'))) report('the tarball has no LICENSE')
  if (manifest.repository?.url !== repositoryUrl) {
    report(`repository.url is ${manifest.repository?.url}, expected ${repositoryUrl}`)
  }

  for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
    for (const [name, range] of Object.entries(manifest[field] ?? {})) {
      if (range.startsWith('workspace:')) report(`${field}.${name} is published as ${range}`)
    }
  }

  const targets = Object.entries(manifest.bin ?? {}).map(([name, target]) => [
    `bin "${name}"`,
    target,
  ])
  for (const [subpath, target] of Object.entries(manifest.exports)) {
    if (typeof target === 'string') {
      targets.push([`"${subpath}"`, target])
      continue
    }
    if (SOURCE in target) report(`"${subpath}" is published with the "${SOURCE}" condition`)
    for (const [condition, file] of Object.entries(target)) {
      if (condition !== SOURCE) targets.push([`"${subpath}" ${condition}`, file])
    }
  }
  for (const [label, target] of targets) {
    const shipped = target.includes('*')
      ? dirname(target.slice(0, target.indexOf('*') + 1))
      : target
    if (!existsSync(join(packed, shipped))) report(`${label} → ${target} is not in the tarball`)
  }
}

rmSync(OUT, { force: true, recursive: true })

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(
  'check-pack: every published tarball has its license and a manifest whose targets it ships',
)
