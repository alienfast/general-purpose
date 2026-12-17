import { List, type ListProps } from '@mui/material'

import type { ExtendMui } from '../ExtendMui.ts'

export interface NavListProps extends ExtendMui<ListProps> {}

export const NavList = (props: NavListProps) => {
  const { children, ...rest } = props
  return (
    // resets the list chrome a host theme may add
    <List sx={{ border: 'none' }} {...rest}>
      {children}
    </List>
  )
}
