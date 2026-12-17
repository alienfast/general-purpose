import { MenuItem as MuiMenuItem, type MenuItemProps as MuiMenuItemProps } from '@mui/material'
import type { Ref } from 'react'
import { type UseClickProps, useClick, useClickOmit, useClickPick } from '../useClick.tsx'

export interface MenuItemProps extends MuiMenuItemProps, UseClickProps<MuiMenuItemProps> {
  ref?: Ref<HTMLLIElement>
}

export const MenuItem = (props: MenuItemProps) => {
  const { ref, ...restProps } = props
  const clickProps = useClick<MuiMenuItemProps, MenuItemProps>(
    useClickPick<MuiMenuItemProps, MenuItemProps>(restProps),
  )
  const rest = useClickOmit<MuiMenuItemProps, MenuItemProps>(restProps)
  return (
    <MuiMenuItem
      {...clickProps}
      {
        ...(rest as any) /*  https://github.com/mui-org/material-ui/pull/16315 */
      }
      ref={ref}
    />
  )
}
