/**
 * Controlled-anchor companion for OverflowMenu, mirroring the useDialogManager/ControlledDialog pairing: the hook
 * owns the anchor and returns a control object the caller spreads onto the menu. It exists so an owner that must
 * close the menu outside of a user interaction — a guided walkthrough advancing to its next step — can do it
 * through the menu's own React state instead of synthesizing a backdrop click.
 */
import { useEventCallback } from '@mui/material'
import { useMemo, useState } from 'react'

/** State and actions that drive an OverflowMenu's anchor from outside the component. */
export interface OverflowMenuControl {
  /** The element the menu hangs off, `null` while closed. Its PRESENCE — not its value — selects controlled mode. */
  anchor: HTMLElement | null
  /** Force the menu closed. Read by the caller only; OverflowMenu never calls it. */
  close: () => void
  /** Called with the anchor the menu wants to move to, `null` when it wants to close. */
  onAnchorChange: (anchor: HTMLElement | null) => void
  /** Whether the menu is open. Read by the caller only — OverflowMenu derives its own `open` from `anchor` the
   *  same way (`anchor != null`); the two definitions must agree. */
  open: boolean
}

export const useOverflowMenuControl = (): OverflowMenuControl => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)

  const onAnchorChange = useEventCallback((next: HTMLElement | null) => {
    setAnchor(next)
  })

  const close = useEventCallback(() => {
    setAnchor(null)
  })

  return useMemo(
    () => ({ anchor, close, onAnchorChange, open: anchor != null }),
    [anchor, close, onAnchorChange],
  )
}
