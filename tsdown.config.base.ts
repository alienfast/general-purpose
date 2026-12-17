import type { UserConfig } from 'tsdown'

const SOURCE = 'src/**/*.{ts,tsx}'
const NOT_SHIPPED = [
  '!src/**/*.{test,stories}.{ts,tsx}',
  '!src/**/*.stories.shared.tsx',
  '!src/**/__tests__/**',
]

/** One output module per source module, so a consumer's bundler drops what it does not import and each `exports` subpath maps to one file. */
export const baseConfig: UserConfig = {
  clean: true,
  deps: { neverBundle: true },
  dts: { sourcemap: true },
  entry: [SOURCE, ...NOT_SHIPPED],
  fixedExtension: false,
  format: 'esm',
  platform: 'neutral',
  root: 'src',
  sourcemap: true,
  target: 'esnext',
  treeshake: false,
  tsconfig: './tsconfig.build.json',
  unbundle: true,
}
