import { defineConfig } from 'tsdown'
import { baseConfig } from '../../tsdown.config.base.ts'

export default defineConfig({
  ...baseConfig,
  // The base ships no story. The style guide's spec stories are the exception, so a host can render them in its own Storybook, under its own theme.
  entry: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.test.{ts,tsx}',
    '!src/**/*.behavior.stories.{ts,tsx}',
    '!src/!(style-guide)/**/*.stories{,.shared}.{ts,tsx}',
    '!src/*.stories{,.shared}.{ts,tsx}',
    '!src/**/__tests__/**',
  ],
})
