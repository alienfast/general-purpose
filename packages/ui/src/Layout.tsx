import { Logger } from '@alienfast/logger'
import { Stack, type StackProps } from '@mui/material'
import Grid, { type GridProps } from '@mui/material/Grid'
import { memo } from 'react'
import { ContainerGrid } from './ContainerGrid.tsx'
import { propsAreEqual } from './util/propsAreEqual.ts'

const log = Logger.get('Layout')

/**
 * Container's spacing under a theme that sets no `MuiGrid.defaultProps.spacing` (2.5 spacing units, 20px at MUI's default spacing). A host that sets a default
 * `Stack` spacing, or pads page content, should use Container's value there so the two agree.
 */
export const SPACING = 2.5 as const

/**
 * Props that only work on Container (Grid container) because they require display: flex
 */
type ContainerOnlyProps =
  | 'container'
  | 'spacing'
  | 'rowSpacing'
  | 'columnSpacing'
  | 'columns'
  | 'direction'
  | 'wrap'
  | 'justifyContent'
  | 'alignItems'
  | 'alignContent'

/**
 * Item props - excludes container-only props that have no effect on items.
 */
export interface ItemProps extends Omit<GridProps, ContainerOnlyProps> {}

/**
 * Container: a Grid container spaced by its `spacing` prop, else the theme's `MuiGrid.defaultProps.spacing`, else `SPACING`.
 * Defaults to size="grow" (fills remaining space).
 */
export const Container = memo((props: GridProps) => {
  const { size = 'grow', ...rest } = props
  return <ContainerGrid fallbackSpacing={SPACING} size={size} {...rest} />
}, propsAreEqual(log))

/**
 * Item: a Grid item.
 * Defaults to size="grow" (fills remaining space).
 */
export const Item = memo((props: ItemProps) => {
  const { size = 'grow', ...rest } = props
  return <Grid size={size} {...rest} />
}, propsAreEqual(log))

// Stack with space-between by default
export const StackSplit = memo((props: StackProps) => {
  const { direction = 'row', sx, ...rest } = props
  return (
    <Stack
      direction={direction}
      sx={[
        { alignItems: 'center', justifyContent: 'space-between' },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
      {...rest}
    />
  )
})
