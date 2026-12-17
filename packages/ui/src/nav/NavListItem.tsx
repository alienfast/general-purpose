import { ListItem, type ListItemProps } from '@mui/material'

import type { ExtendMui } from '../ExtendMui.ts'

export interface NavListItemProps extends ExtendMui<ListItemProps> {}

export const NavListItem = (props: NavListItemProps) => {
  const { children, ...rest } = props
  return (
    // resets the row chrome a host theme may add
    <ListItem
      sx={{
        // don't alter the bg on hover
        '&:hover': { backgroundColor: 'transparent' },
        '&:not(:last-child)': {
          borderBottom: 0,
        },
        backgroundColor: 'transparent',
        border: 'none',
        p: 0,
      }}
      {...rest}
    >
      {children}
    </ListItem>
  )
}
