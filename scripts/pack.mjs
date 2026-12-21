// The `prepack` and `postpack` script of every published package, run from the package directory. A tarball needs two things the working tree does not have:
// the license beside the manifest, and an `exports` map without the `@alienfast/source` condition, which names `./src` files the tarball does not ship.
// The manifest is rewritten in place and restored afterwards because the release packs with lerna, which does not apply pnpm's `publishConfig` overrides.

import { copyFileSync, existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const SOURCE = '@alienfast/source'
const MANIFEST = 'package.json'
const BACKUP = 'package.json.packing'
const LICENSE = 'LICENSE'

const phase = process.argv[2]

if (phase === 'prepack') {
  if (existsSync(BACKUP)) {
    throw new Error(
      `${BACKUP} exists: an earlier pack did not finish. Move it back over ${MANIFEST}.`,
    )
  }
  copyFileSync(join(import.meta.dirname, '..', LICENSE), LICENSE)

  const original = readFileSync(MANIFEST, 'utf8')
  const manifest = JSON.parse(original)
  manifest.exports = Object.fromEntries(
    Object.entries(manifest.exports).map(([subpath, target]) => {
      if (typeof target === 'string') return [subpath, target]
      const { [SOURCE]: _source, ...published } = target
      return [subpath, published]
    }),
  )
  writeFileSync(BACKUP, original)
  writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`)
} else if (phase === 'postpack') {
  if (existsSync(BACKUP)) renameSync(BACKUP, MANIFEST)
  rmSync(LICENSE, { force: true })
} else {
  throw new Error(`usage: node scripts/pack.mjs prepack|postpack (got ${phase})`)
}
