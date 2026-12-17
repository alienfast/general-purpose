import { Fab as MuiFab, type FabProps as MuiFabProps } from '@mui/material'

import type { ExtendMui } from '../ExtendMui.ts'

export interface FabProps extends ExtendMui<MuiFabProps> {
  bottomRight?: boolean
  className?: string
  fixed?: boolean
}

export const Fab = (props: FabProps) => {
  const { bottomRight = false, children, color = 'primary', fixed = false, ...rest } = props

  return (
    <MuiFab
      sx={{
        m: 2,
        ...(bottomRight && { bottom: 0, m: 4, position: 'absolute', right: 0 }),
        ...(fixed && { position: 'fixed', zIndex: 1 }),
      }}
      color={color}
      {...rest}
    >
      {children}
    </MuiFab>
  )
}
