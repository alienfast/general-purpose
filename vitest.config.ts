import { defineConfig } from 'vitest/config'

// Gathers every project for the Vitest editor extension and `vitest --project=<name>`. `pnpm test` runs vitest inside each package through turbo, which reads that
// package's own config only.
export default defineConfig({
  test: {
    projects: ['.storybook', 'packages/*'],
  },
})
