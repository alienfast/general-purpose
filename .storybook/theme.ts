import { createTheme } from '@alienfast/ui/createTheme'
import { createTheme as createMuiTheme, lighten } from '@mui/material/styles'

const COLORS = ['primary', 'secondary', 'error', 'info', 'success', 'warning'] as const

const SEVERITIES = ['error', 'info', 'success', 'warning'] as const

const stock = createMuiTheme().palette

/**
 * What the components expect a host theme to supply on top of stock MUI: `.light` as a pale surface tint that text stays readable on (stock MUI's is a
 * mid-tone), and a default `Stack` spacing.
 */
export const createStoryTheme = (options: { disableAnimations: boolean }) =>
  createTheme(options, {
    components: {
      // MUI draws an outlined Alert's border in `.light`, which a pale tint would all but erase.
      MuiAlert: {
        styleOverrides: {
          root: ({ theme }) => ({
            variants: SEVERITIES.map((severity) => ({
              props: { severity, variant: 'outlined' },
              style: { borderColor: theme.palette[severity].main },
            })),
          }),
        },
      },
      MuiStack: { defaultProps: { spacing: 2 } },
    },
    palette: Object.fromEntries(
      COLORS.map((color) => {
        const { dark, main } = stock[color]
        return [color, { dark, light: lighten(main, 0.92), main }]
      }),
    ),
  })
