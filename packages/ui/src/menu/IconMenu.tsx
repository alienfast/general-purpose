import { type ButtonBaseProps, Menu } from '@mui/material'

import {
  cloneElement,
  type HTMLAttributes,
  type MouseEvent,
  type ReactElement,
  useState,
} from 'react'

export interface IconMenuRenderArgs {
  closeMenu: () => void
}

export interface IconMenuProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /**
   * id that connects icon -> menu
   */
  id: string
  button: ReactElement<ButtonBaseProps>
  children: (args: IconMenuRenderArgs) => ReactElement[] | null
}

/**
 * Basic menu with triggered by an icon
 */
export const IconMenu = (props: IconMenuProps) => {
  const [anchorEl, setAnchorEl] = useState<undefined | HTMLElement>(undefined)
  const [open, setOpen] = useState<boolean>(false)
  const { button, children, id, ...rest } = props
  const onClick = (event: MouseEvent<HTMLButtonElement>) => {
    setOpen(true)
    setAnchorEl(event.currentTarget)
  }

  const closeMenu = () => {
    setOpen(false)
  }

  return (
    <div {...rest}>
      {cloneElement(button, { 'aria-haspopup': 'true', 'aria-owns': id, onClick })}
      <Menu id={id} anchorEl={anchorEl} open={open} onClose={() => closeMenu()}>
        {children({ closeMenu })}
      </Menu>
    </div>
  )
}
