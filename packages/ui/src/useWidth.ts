// @see https://mui.com/material-ui/react-use-media-query/#migrating-from-withwidth

import { useMediaQuery, useTheme } from '@mui/material'
import type { Breakpoint /*, keys as keys */ } from '@mui/material/styles'

/**
 * Be careful using this hook. It only works because the number of
 * breakpoints in theme is static. It may break once you change the number of
 * breakpoints. See https://reactjs.org/docs/hooks-rules.html#only-call-hooks-at-the-top-level
 */
export const useWidth = () => {
  const theme = useTheme()
  const keys: readonly Breakpoint[] = [...theme.breakpoints.keys].reverse()

  // Call all useMediaQuery hooks at the top level
  const xlUp = useMediaQuery(theme.breakpoints.up('xl'))
  const lgUp = useMediaQuery(theme.breakpoints.up('lg'))
  const mdUp = useMediaQuery(theme.breakpoints.up('md'))
  const smUp = useMediaQuery(theme.breakpoints.up('sm'))
  const xsUp = useMediaQuery(theme.breakpoints.up('xs'))

  const matches = [xlUp, lgUp, mdUp, smUp, xsUp]

  // Find the first matching breakpoint
  for (let i = 0; i < keys.length; i++) {
    if (matches[i]) {
      return keys[i]
    }
  }

  return 'xs'
}

// export const keys: Breakpoint[] = ['xs', 'sm', 'md', 'lg', 'xl']

export const useBreakpointBelow = (breakpoint: Breakpoint) => {
  const theme = useTheme()
  const keys: readonly Breakpoint[] = theme.breakpoints.keys
  const below = keys[keys.indexOf(breakpoint) - 1]
  return below
}

/**
 * By default, returns true if screen width is the same or greater than the given breakpoint.
 */
export const useIsWidthUp = (breakpoint: Breakpoint, width: Breakpoint, inclusive = true) => {
  const theme = useTheme()
  const keys: readonly Breakpoint[] = theme.breakpoints.keys
  if (inclusive) {
    return keys.indexOf(breakpoint) <= keys.indexOf(width)
  }
  return keys.indexOf(breakpoint) < keys.indexOf(width)
}

/**
 * By default, returns true if screen width is the same or less than the given breakpoint.
 */
export const useIsWidthDown = (breakpoint: Breakpoint, width: Breakpoint, inclusive = true) => {
  const theme = useTheme()
  const keys: readonly Breakpoint[] = theme.breakpoints.keys
  if (inclusive) {
    return keys.indexOf(width) <= keys.indexOf(breakpoint)
  }
  return keys.indexOf(width) < keys.indexOf(breakpoint)
}

/**
 * Find all breakpoints from reference and up (inclusive)
 */
// export const breakpointsGreaterThanOrEqual = (reference: Breakpoint) => {
//   const result: Breakpoint[] = []
//   for (const breakpoint of keys) {
//     if (isWidthUp(reference, breakpoint)) {
//       result.push(breakpoint)
//     }
//   }
//   return result
// }
