// `exports` maps are written by hand, one subpath per public module, so a moved file or a typo would only fail in a consumer. This checks that every target a map names
// exists: the source one always, and with `--dist` (after a build) the built ones too.

import { existsSync, globSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const SOURCE = '@alienfast/source'
const withDist = process.argv.includes('--dist')
const problems = []

for (const manifest of globSync('packages/*/package.json').sort()) {
  const dir = dirname(manifest)
  const { bin = {}, exports: map } = JSON.parse(readFileSync(manifest, 'utf8'))

  for (const [subpath, target] of Object.entries(map)) {
    if (typeof target === 'string') {
      const exists = target.includes('*')
        ? globSync(join(dir, target.replace('*', '**/*.*'))).length > 0
        : existsSync(join(dir, target))
      if (!exists) problems.push(`${manifest}: "${subpath}" → ${target} does not exist`)
      continue
    }

    const source = target[SOURCE]
    if (!source) {
      problems.push(`${manifest}: "${subpath}" has no "${SOURCE}" target`)
      continue
    }
    if (Object.keys(target)[0] !== SOURCE) {
      problems.push(
        `${manifest}: "${subpath}" must list "${SOURCE}" first, since the first matching condition wins`,
      )
    }
    if (!existsSync(join(dir, source)))
      problems.push(`${manifest}: "${subpath}" → ${source} does not exist`)

    const built = source.replace(/^\.\/src\//, './dist/').replace(/\.tsx?$/, '')
    for (const [condition, expected] of [
      ['types', `${built}.d.ts`],
      ['default', `${built}.js`],
    ]) {
      if (target[condition] !== expected) {
        problems.push(
          `${manifest}: "${subpath}" ${condition} is ${target[condition]}, expected ${expected}`,
        )
      } else if (withDist && !existsSync(join(dir, expected))) {
        problems.push(`${manifest}: "${subpath}" → ${expected} was not built`)
      }
    }
  }

  for (const [name, target] of Object.entries(bin)) {
    if (withDist && !existsSync(join(dir, target)))
      problems.push(`${manifest}: bin "${name}" → ${target} was not built`)
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(
  `check-exports: every exports target exists${withDist ? ' in source and dist' : ' in source'}`,
)
