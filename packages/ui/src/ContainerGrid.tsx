'use client'

import { useTheme } from '@mui/material'
import Grid, { type GridProps } from '@mui/material/Grid'

interface ContainerGridProps extends GridProps {
  fallbackSpacing: GridProps['spacing']
}

/**
 * The Grid behind `Container`. Reading the theme's default spacing takes a hook, so it lives in a client module of its own: `Layout.tsx` stays free of hooks and
 * a server component can keep importing `Container` and `SPACING` from it.
 */
export const ContainerGrid = ({ fallbackSpacing, spacing, ...rest }: ContainerGridProps) => {
  const themeSpacing = useTheme().components?.MuiGrid?.defaultProps?.spacing
  return <Grid container spacing={spacing ?? themeSpacing ?? fallbackSpacing} {...rest} />
}
