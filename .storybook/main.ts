import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { StorybookConfig } from '@storybook/nextjs-vite'

const config: StorybookConfig = {
  addons: [
    getAbsolutePath('@alienfast/storybook-addon-form'),
    getAbsolutePath('@storybook/addon-links'),
    getAbsolutePath('@storybook/addon-vitest'),
    getAbsolutePath('storybook-addon-pseudo-states'),
  ],
  core: {
    // storybookTest reads this to decide whether to POST a "test-run" event, so leaving it on would put an outbound call on every test run.
    disableTelemetry: true,
    disableWhatsNewNotifications: true,
  },
  framework: {
    name: getAbsolutePath('@storybook/nextjs-vite'),
    options: { builder: { viteConfigPath: '.storybook/vite.config.ts' } },
  },
  stories: ['../packages/*/src/**/*.stories.tsx'],
  typescript: { reactDocgen: 'react-docgen' },
}

export default config

/** pnpm's nested layout hides an addon's own dependencies from Storybook's bare-name resolution, so each is named by its absolute path. */
function getAbsolutePath(value: string): any {
  return dirname(fileURLToPath(import.meta.resolve(`${value}/package.json`)))
}
