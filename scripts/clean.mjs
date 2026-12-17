import { globSync, rmSync } from 'node:fs'

const GENERATED = [
  'packages/*/dist',
  'packages/*/.turbo',
  'packages/*/node_modules/.vitest-cache',
  'packages/*/*.tsbuildinfo',
  '.storybook/dist',
  '.turbo',
  'node_modules/.cache',
]

for (const path of globSync(GENERATED)) {
  rmSync(path, { force: true, recursive: true })
}
