import { fileURLToPath } from 'node:url'
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig, mergeConfig } from 'vitest/config'
import { clearCookies } from './browserCommands.ts'
import sharedViteConfig from './vite.config.ts'

// Runs every story in headless chromium, so a play function that throws is an ordinary test failure. A browser rather than jsdom: plays read computed styles and
// drive MUI overlays, neither of which jsdom resolves faithfully.
export default mergeConfig(
  sharedViteConfig,
  defineConfig({
    // preview.tsx reads this to disable MUI transitions, whose timing races assertions on a closing dialog.
    define: { __STORYBOOK_DISABLE_ANIMATIONS__: 'true' },
    // Vitest 5 keeps `process.env` in the browser environment, so without this the dependency optimizer leaves NODE_ENV unreplaced in pre-bundled dependencies and
    // React's jsx-dev-runtime resolves to the build whose `jsxDEV` is undefined.
    optimizeDeps: {
      rolldownOptions: {
        transform: { define: { 'process.env.NODE_ENV': JSON.stringify('test') } },
      },
    },
    plugins: [
      storybookTest({
        configDir: fileURLToPath(new URL('.', import.meta.url)),
        // Names an entry of preview.tsx's `parameters.viewport.options`. addon-vitest sets the page's viewport from this before every play, so
        // `test.browser.viewport` would be overwritten.
        initialGlobals: { viewport: { value: 'lg' } },
        storybookUrl: 'http://localhost:8006',
        tags: { skip: ['render-only'] },
      }),
    ],
    test: {
      browser: {
        commands: { clearCookies },
        enabled: true,
        headless: true,
        instances: [{ browser: 'chromium' }],
        // A fixed zone, so date assertions do not depend on the machine. Negative on purpose: that is where a midnight-UTC value reads back as the previous day
        // under a naive local-calendar read.
        provider: playwright({ contextOptions: { timezoneId: 'America/Chicago' } }),
      },
      clearMocks: false,
      maxWorkers: 6,
      name: 'storybook',
      // storybookTest resolves main.ts's `stories` globs against this; `.storybook` would turn each into a pattern that matches nothing.
      root: fileURLToPath(new URL('..', import.meta.url)),
      setupFiles: [fileURLToPath(new URL('./vitest.setup.ts', import.meta.url))],
      // Has to exceed the sum of a story's sequential `waitFor` budgets, so a lost wait fails as an assertion with a DOM dump and not as a bare timeout.
      testTimeout: 45_000,
    },
  }),
)
