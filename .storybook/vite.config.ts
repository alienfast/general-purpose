import { globSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defaultClientConditions, defineConfig } from 'vite'
import i18nextLoader from 'vite-plugin-i18next-loader'
import { SOURCE_CONDITION } from '../vitest.config.base.ts'

const root = fileURLToPath(new URL('..', import.meta.url))

// Shared by the Storybook builder (main.ts's `viteConfigPath`) and the browser test project (vitest.config.ts), since storybookTest never reads that option.
export default defineConfig({
  plugins: [
    react(),
    i18nextLoader({
      namespaceResolution: 'basename',
      paths: globSync(['packages/*/locales', '.storybook/locales'], { cwd: root }).map(
        (path) => `${root}${path}`,
      ),
    }),
  ],
  resolve: {
    conditions: [SOURCE_CONDITION, ...defaultClientConditions],
    // One copy each: a second one splits a React context, so a provider in one package goes unseen in another.
    dedupe: [
      '@apollo/client',
      '@emotion/react',
      '@emotion/styled',
      '@mui/material',
      'i18next',
      'react',
      'react-dom',
      'react-final-form',
      'react-i18next',
    ],
  },
})
