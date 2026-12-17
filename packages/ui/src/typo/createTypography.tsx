import { Logger } from '@alienfast/logger'
import { Typography, type TypographyProps } from '@mui/material'

import { type ElementType, memo } from 'react'

import { propsAreEqual } from '../util/propsAreEqual.ts'

const log = Logger.get('createTypography')

export function createTypography<DC extends ElementType>(
  displayName: string,
  variant: TypographyProps['variant'],
  defaultComponent: DC,
) {
  // biome-ignore lint/correctness/noComponentHookFactories: every variant is built once at module scope, never during a render
  const NamedTypo = <C extends ElementType>(props: TypographyProps<C, { component?: C }>) => {
    const { component, ...rest } = props
    return (
      <Typography component={(component as any) || defaultComponent} variant={variant} {...rest} />
    )
  }
  NamedTypo.displayName = displayName
  return memo(NamedTypo, propsAreEqual(log))
}
