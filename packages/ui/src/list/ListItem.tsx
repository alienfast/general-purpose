import { ListItem as MuiListItem, type ListItemProps as MuiListItemProps } from '@mui/material'

import { type UseClickProps, useClick, useClickOmit, useClickPick } from '../useClick.tsx'

export interface ListItemProps extends MuiListItemProps, UseClickProps<MuiListItemProps> {}

/**
 * This class merely wraps the MUI ListItem with the use of click handlers connected to the router.
 */
export const ListItem = (props: ListItemProps) => {
  const clickProps = useClick<MuiListItemProps, ListItemProps>(
    useClickPick<MuiListItemProps, ListItemProps>(props),
  )
  const rest = useClickOmit<MuiListItemProps, ListItemProps>(props)
  return <MuiListItem {...clickProps} {...rest} />
}
