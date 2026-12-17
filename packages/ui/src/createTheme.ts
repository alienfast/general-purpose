import { createTheme as createMuiTheme } from '@mui/material'
import { responsiveFontSizes, type ThemeOptions } from '@mui/material/styles'
import { merge } from 'lodash-es'
import type { CSSProperties } from 'react'

export interface Ui {
  app: {
    appBar: { minHeight: CSSProperties['height'] }
    appDrawer: { width: CSSProperties['width'] }
  }
}

/**
 * Augment the Theme interface with the app-shell layout properties
 *
 * @see https://mui.com/material-ui/customization/theming/#custom-variables
 * @see https://mui.com/material-ui/customization/theming/#typescript
 */
declare module '@mui/material/styles' {
  interface Theme {
    ui: Ui
  }
  // allow configuration using `createTheme`
  interface ThemeOptions {
    ui?: Partial<Ui>
  }
}

const uiComponentOptions: ThemeOptions = {
  ui: {
    app: {
      appBar: { minHeight: 47 },
      appDrawer: { width: 250 },
    },
  },
}

const disabledAnimationsThemeOptions: ThemeOptions = {
  components: {
    MuiButtonBase: {
      defaultProps: {
        disableRipple: true, // glowing ripple is difficult to capture in chromatic without showing diff
      },
    },
  },
  // https://github.com/mui/material-ui/issues/10560
  transitions: {
    create: () => 'none', //  `transition: none;` everywhere
  },
}

export function createTheme(
  options: { disableAnimations?: boolean },
  ...overrides: ThemeOptions[]
) {
  const { disableAnimations = false } = options
  // must use merge so we go deep and add these defaults; the empty target keeps the module-level defaults from being mutated
  const resolvedTheme: ThemeOptions = merge(
    {},
    uiComponentOptions,
    disableAnimations ? disabledAnimationsThemeOptions : {},
    ...overrides,
  )

  // automatically makes all typography variants responsive by generating CSS media queries at MUI's
  // breakpoints (xs, sm, md, lg, xl). It scales fonts proportionally - smaller on mobile, larger on desktop.
  return responsiveFontSizes(createMuiTheme(resolvedTheme))
}
