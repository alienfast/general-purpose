import { defaultClientConditions, defaultServerConditions } from 'vite'
import type { ViteUserConfig } from 'vitest/config'

/** The `exports` condition each package's source sits behind, so tests run against source and need no build. */
export const SOURCE_CONDITION = '@alienfast/source'

/** Merged into every package's own config: a directory entry in the root config's `projects` does not inherit that file's `test` options. */
export const baseConfig: ViteUserConfig = {
  resolve: { conditions: [SOURCE_CONDITION, ...defaultClientConditions] },
  ssr: { resolve: { conditions: [SOURCE_CONDITION, ...defaultServerConditions] } },
  test: {
    clearMocks: false,
    environment: 'node',
    // A cache directory per package, so parallel projects never clear a shared one under each other.
    fsModuleCachePath: 'node_modules/.vitest-cache',
  },
}

/**
 * For the packages that render MUI. @mui/material's ESM build directory-imports react-transition-group, which Node's ESM loader rejects when the dependency is
 * externalized, so Vite has to transform both.
 */
export const muiConfig: ViteUserConfig = {
  test: { server: { deps: { inline: [/@mui\//, /react-transition-group/] } } },
}
