import type { SxProps, Theme } from '@mui/material'
import type { SystemStyleObject } from '@mui/system'
import type { CSSProperties } from 'react'

export interface Stylable {
  className?: string
  style?: CSSProperties
}

/**
 * All standard components exposed by `material-ui` are `StyledComponents` with
 * certain `classes`, on which one can also set a top-level `className` and inline
 * `style`.
 */
export type ExtendMui<C, Removals extends keyof C = never> = Omit<C, 'classes' | Removals>

/**
 * Easy way to allow a base component to provide sx and allow external sx to be passed in.
 *
 * @param componentSx object based form of sx used by our base component
 * @param inSx any form of sx passed in from external
 * @returns combined sx
 */
export const sxx = (
  componentSx?: SystemStyleObject<Theme>, // restrict to object style sx for simplicity
  inSx?: SxProps<Theme>,
): SxProps<Theme> | undefined => {
  let finalSx: SxProps<Theme> | undefined
  if (inSx === undefined) {
    finalSx = componentSx
  } else if (componentSx === undefined) {
    finalSx = inSx
  } else if (Array.isArray(inSx)) {
    finalSx = [componentSx, ...inSx]
  } else if (typeof inSx === 'function') {
    finalSx = (theme: Theme) => {
      return { ...componentSx, ...inSx(theme) }
    }
  } else {
    finalSx = { ...componentSx, ...inSx }
  }

  return finalSx
}

/**
 * Easy way to allow a base component to provide sx and allow external sx to be passed in.
 *
 * @param componentSx object based form of sx used by our base component
 * @param inSx any form of sx passed in from external
 * @returns all props with a combined sx
 */
export const sxxRest = <Props extends { sx?: SxProps<Theme> }>(
  componentSx?: SystemStyleObject<Theme>, // restrict to object style sx for simplicity
  props?: Props,
): Props => {
  const { sx: inSx, ...rest } = props || {}
  return { ...rest, sx: sxx(componentSx, inSx) } as Props // ugh https://stackoverflow.com/a/59363875/2363935
}
