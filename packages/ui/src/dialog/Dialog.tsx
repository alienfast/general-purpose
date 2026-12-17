import { Dialog as MuiDialog, type DialogProps as MuiDialogProps, useTheme } from '@mui/material'
import { dialogClasses } from '@mui/material/Dialog'
import type { Breakpoint } from '@mui/material/styles'
import { useForkRef } from '@mui/material/utils'

import {
  type FocusEvent as ReactFocusEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import type { ExtendMui } from '../ExtendMui.ts'
import { useIsWidthDown, useWidth } from '../useWidth.ts'
import { DialogOpenContext } from './DialogOpenContext.ts'
import {
  type DialogMinWidth,
  DialogMinWidthContext,
  type RegisterDialogMinWidth,
} from './useDialogMinWidth.ts'

// MUI's `.MuiDialog-paper` keeps `margin: 32` per side; the same `calc(100% - 64px)` MUI uses for `fullWidth` and `scroll: 'body'`.
const PAPER_GUTTERS = 64

export interface DialogProps extends ExtendMui<MuiDialogProps> {
  /**
   * Enforce a minimum width (to prevent dialogs from looking too thin) when screen size allows.
   * The dialog will have at least this width when the screen is at or above the specified breakpoint, except that the floor never
   * exceeds the screen minus the paper's 32px gutters per side (so just past the breakpoint the dialog is narrower than the floor).
   * Below the specified breakpoint the floor steps down through the standard sizes: each standard floor from `sm` up to this one
   * applies from its own breakpoint, so a raised floor is never narrower than the default `sm` one.
   * The floor may exceed `maxWidth`, but not the screen.
   *
   * Examples:
   *  | minWidth | screenWidth | dialogWidth
   *  | -------- | ----------- | -----------------------------------------------------------------------
   *  | lg       | sm..md      | the largest standard floor reached (sm, then md), each clamped to screen − 64px
   *  | lg       | lg+         | at least lg width, or screen − 64px just past lg
   *  | sm       | sm+         | at least sm width, or screen − 64px just past sm
   *
   * Content can grow up to the `maxWidth` prop (defaults to 'lg').
   *
   * This is a floor, and the widest floor wins: content may raise it for itself via `useDialogMinWidth`, but no request can lower it
   * below what is set here. A dialog whose content declares its own width should therefore leave this unset.
   */
  minWidth?: Breakpoint
  /**
   * When true, ESC and backdrop click are no-ops. Wire to the dialog's
   * in-flight pending state (e.g. `saving` or `isPending`) to prevent
   * users from closing the dialog while a write mutation is resolving —
   * which would silently drop in-progress state.
   */
  disableCloseWhilePending?: boolean
  /**
   * When true, pressing ESC is a no-op. v9 removed this prop from MUI's Dialog,
   * so the wrapper implements it itself by guarding `onClose` on the
   * `escapeKeyDown` reason rather than forwarding it to the underlying dialog.
   */
  disableEscapeKeyDown?: boolean
}

// The id of the control a menu is labelled by, for an element inside one. The label is the link that still holds once the menu has closed: OverflowMenu's
// trigger sets `aria-controls` only while open.
const labellerOfMenuAround = (el: Element) =>
  el.closest('[role="menu"]')?.getAttribute('aria-labelledby')

// MUI restores focus to the opener on close, but a dialog closed while the menu it opened from is still exiting leaves focus on that menu's item, which is
// about to unmount, so focus inside the opener's own menu counts as lost.
const restoreFocusToOpener = (opener: HTMLElement | null, dialogRoot: HTMLElement | null) => {
  if (opener === null) return
  const active = document.activeElement
  const focusLost =
    active === null ||
    active === document.body ||
    dialogRoot?.contains(active) ||
    labellerOfMenuAround(active) === opener.id
  if (!focusLost) return
  if (opener.isConnected) opener.focus()
}

// A menu item that opens a dialog holds focus, and MUI's trap restores to the control that opened the menu only when that control held focus then, which a
// click does not guarantee (Safari and Firefox on macOS do not focus a button on click): the opener is the control the menu is labelled by.
const openerOf = (from: HTMLElement): HTMLElement => {
  const labelledBy = labellerOfMenuAround(from)
  const trigger = labelledBy ? document.getElementById(labelledBy) : null
  return trigger ?? from
}

// MUI's focus trap recovers lost focus onto the unnamed `.MuiDialog-container`, not the named Paper. The listeners are native and sit on this dialog's own
// root: React's synthetic focus events bubble through portals into an outer dialog's handlers. In Chromium a focusout to nowhere repairs both a removed and a
// disabled control. MUI's trap notes that Edge, Safari and Firefox fire no focus event when the focused area stops being one, so the observer repairs a
// removal there, and only when the last element focused inside this root is gone: a focus lost elsewhere in the document is not this dialog's to take.
// Anywhere else focus is left on the body, the trap's 50ms poll lands it on the container and the backstop moves it to the Paper. Each repair waits behind
// the microtasks the commit queued (the observer behind one more, as its delivery precedes them), so another component's focus claim wins.
const useRepairLostFocus = (open: boolean | undefined, root: HTMLElement | null) => {
  useEffect(() => {
    if (!open || !root) return
    let active = true
    const initial = document.activeElement
    let lastFocused: HTMLElement | null =
      initial instanceof HTMLElement && root.contains(initial) ? initial : null
    const paperOf = () => root.querySelector<HTMLElement>(`.${dialogClasses.paper}`)
    const repair = () => {
      if (!active || !root.isConnected) return
      const focused = document.activeElement
      if (focused === null || focused === document.body) paperOf()?.focus()
    }
    const repairRemoval = () => {
      if (lastFocused !== null && !root.contains(lastFocused)) repair()
    }
    const handleFocusOut = (event: FocusEvent) => {
      const { relatedTarget } = event
      // relatedTarget is null when focus went nowhere or left the window; repair's activeElement check tells them apart.
      if (relatedTarget === null) queueMicrotask(repair)
      else if (!(relatedTarget instanceof Node) || !root.contains(relatedTarget)) lastFocused = null
    }
    const observer = new MutationObserver(() => queueMicrotask(repairRemoval))
    observer.observe(root, { childList: true, subtree: true })
    const handleFocusIn = (event: FocusEvent) => {
      const { target } = event
      if (!(target instanceof HTMLElement)) return
      lastFocused = target
      if (target.parentElement === root && target.classList.contains(dialogClasses.container)) {
        paperOf()?.focus()
      }
    }
    root.addEventListener('focusout', handleFocusOut)
    root.addEventListener('focusin', handleFocusIn)
    return () => {
      active = false
      observer.disconnect()
      root.removeEventListener('focusout', handleFocusOut)
      root.removeEventListener('focusin', handleFocusIn)
    }
  }, [open, root])
}

export const Dialog = (props: DialogProps) => {
  const {
    children,
    disableCloseWhilePending,
    disableEscapeKeyDown: disableEscapeKeyDownProp,
    disableRestoreFocus,
    fullScreen: fullScreenProp,
    maxWidth = 'lg', // allow it to grow as big as you want
    minWidth = 'sm', // other than mobile (which will be full screen), default a minimum size
    onClose: onCloseProp,
    onFocus: onFocusProp,
    open,
    ref: refProp,
    slotProps,
    scroll = 'paper',
    sx,
    ...rest
  } = props

  // State, not a ref: the Modal mounts its root a render after `open` flips, and the listeners must attach when it arrives.
  const [root, setRoot] = useState<HTMLElement | null>(null)
  const forkedRootRef = useForkRef(setRoot, refProp)
  useRepairLostFocus(open, root)

  const theme = useTheme()
  const width = useWidth()

  const [requests, setRequests] = useState<Record<string, DialogMinWidth>>({})
  const register = useCallback<RegisterDialogMinWidth>((id, requested) => {
    setRequests((prev) => {
      if (prev[id] === requested) return prev
      const next = { ...prev }
      if (requested === undefined) {
        delete next[id]
      } else {
        next[id] = requested
      }
      return next
    })
  }, [])

  // Every request is a floor, so the effective floor is the widest of them. `fullScreen` below deliberately stays on the prop:
  // content can't request 'xs', and so can't take away fullScreen-on-mobile.
  const keys: readonly Breakpoint[] = theme.breakpoints.keys
  const effectiveMinWidth = Object.values(requests).reduce(
    (widest, requested) => (keys.indexOf(requested) > keys.indexOf(widest) ? requested : widest),
    minWidth,
  )
  // Every standard floor from `sm` through the effective one, ascending: later media rules win at equal specificity, so the largest floor
  // reached applies and a raised floor steps down through the smaller sizes instead of dropping to content width below its breakpoint.
  const floorKeys = keys.slice(keys.indexOf('sm'), keys.indexOf(effectiveMinWidth) + 1)
  const floorRules = Object.fromEntries(
    floorKeys.map((key) => [
      theme.breakpoints.up(key),
      { minWidth: `min(${theme.breakpoints.values[key]}px, 100% - ${PAPER_GUTTERS}px)` },
    ]),
  )

  /**
   * This is the implementation of `withMobileDialog`.
   */
  const isMobile = useIsWidthDown('xs', width)
  let fullScreen: boolean
  if (fullScreenProp !== undefined) {
    fullScreen = fullScreenProp
  } else if (minWidth === 'xs') {
    // if minWidth is marked as xs, we want to avoid the full screen on mobile
    fullScreen = false
  } else {
    fullScreen = isMobile
  }

  // Layout, not passive: the flag must be current at commit, before a continuation that resolves between renders can read it.
  const openRef = useRef(open)
  useLayoutEffect(() => {
    openRef.current = open
  }, [open])

  // The first focus entering from outside the dialog's root names the opener — MUI's restore target, minus anything inside the dialog. Only an open dialog
  // names one: the effect below is what clears it, and it exists only while `open`.
  const openerRef = useRef<HTMLElement | null>(null)
  const dialogRootRef = useRef<HTMLElement | null>(null)
  const handleFocus = (event: ReactFocusEvent<HTMLDivElement>) => {
    onFocusProp?.(event)
    // A caller that opted out of focus restore gets no fallback either: with no opener captured, the close handler has nothing to hand focus to.
    if (disableRestoreFocus || !open) return
    const from = event.relatedTarget
    if (
      openerRef.current === null &&
      from instanceof HTMLElement &&
      !event.currentTarget.contains(from)
    ) {
      openerRef.current = openerOf(from)
      dialogRootRef.current = event.currentTarget
    }
  }

  // MUI's restore is a passive effect cleanup of its FocusTrap, which on unmount runs after this one, so judge where focus ended up a microtask later.
  useEffect(() => {
    if (!open) return
    return () => {
      const opener = openerRef.current
      const dialogRoot = dialogRootRef.current
      openerRef.current = null
      dialogRootRef.current = null
      queueMicrotask(() => restoreFocusToOpener(opener, dialogRoot))
    }
  }, [open])

  return (
    <MuiDialog
      maxWidth={maxWidth}
      {...rest}
      ref={forkedRootRef}
      disableRestoreFocus={disableRestoreFocus}
      open={open}
      onFocus={handleFocus}
      onClose={(event, reason) => {
        if (
          disableCloseWhilePending &&
          (reason === 'backdropClick' || reason === 'escapeKeyDown')
        ) {
          return
        }
        if (disableEscapeKeyDownProp && reason === 'escapeKeyDown') {
          return
        }
        onCloseProp?.(event, reason)
      }}
      // Array form, not a spread merge: a caller's sx keyed on `& .MuiDialog-paper` would replace the width rule below wholesale under a
      // shallow merge, rather than layering on it.
      sx={[
        {
          // Target the dialog's own surface only (`.MuiDialog-paper`), NOT every descendant `.MuiPaper-root`. Alert/Card/etc.
          // are Paper-based too, so a bare `& .MuiPaper-root` forced them to `minWidth` and overflowed the content (scrollbar).
          // The floor beats `maxWidth` on purpose, but each step is clamped to the paper's containing block so a viewport just past a
          // breakpoint keeps the gutters instead of overflowing them.
          '& .MuiDialog-paper': floorRules,
          // `scroll="paper"` keeps the title and the actions in view by shrinking the content, but a `<form>` around them is itself the paper's flex item and
          // will not shrink below its own content, so past the window's height all three would scroll away together.
          '& .MuiDialog-paper > form': { minHeight: 0 },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      fullScreen={fullScreen}
      scroll={scroll}
      slotProps={slotProps}
    >
      <DialogOpenContext value={openRef}>
        <DialogMinWidthContext value={register}>{children}</DialogMinWidthContext>
      </DialogOpenContext>
    </MuiDialog>
  )
}
