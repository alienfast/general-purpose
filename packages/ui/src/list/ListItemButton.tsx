import {
  ListItemButton as MuiListItemButton,
  type ListItemButtonProps as MuiListItemButtonProps,
} from '@mui/material'

import { type UseClickProps, useClick, useClickOmit, useClickPick } from '../useClick.tsx'

export interface ListItemButtonProps
  extends MuiListItemButtonProps,
    UseClickProps<MuiListItemButtonProps> {}

/**
 * This class merely wraps the MUI ListItem with the use of click handlers connected to the router.
 */
export const ListItemButton = (props: ListItemButtonProps) => {
  const clickProps = useClick<MuiListItemButtonProps, ListItemButtonProps>(
    useClickPick<MuiListItemButtonProps, ListItemButtonProps>(props),
  )
  const rest = useClickOmit<MuiListItemButtonProps, ListItemButtonProps>(props)
  return <MuiListItemButton {...clickProps} {...rest} />
}
