import type { Breakpoint } from '@mui/material/styles'
import { createContext, useContext, useEffect, useId, useLayoutEffect } from 'react'

/** `xs` is Dialog's opt-out of fullScreen-on-mobile — a decision for the shell, never for the content it happens to be showing. */
export type DialogMinWidth = Exclude<Breakpoint, 'xs'>

export type RegisterDialogMinWidth = (id: string, minWidth: DialogMinWidth | undefined) => void

export const DialogMinWidthContext = createContext<RegisterDialogMinWidth | undefined>(undefined)

// React warns that useLayoutEffect does nothing on the server; the pre-paint guarantee it buys us only means anything in a browser anyway.
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * Lets dialog *content* declare the width floor it needs, so a `<Dialog>` that swaps its body between surfaces of different shapes
 * (a tabbed entity view, then a two-line delete confirmation) sizes itself to whatever is currently on screen. The shell can't make
 * that call: the content it renders may itself route to sub-content the shell knows nothing about.
 *
 * Three things to know before calling it:
 *
 * - **Requests are floors, and the widest live one wins.** Content that renders sub-content must withdraw its own request (pass
 *   `undefined`) while the sub-content owns the surface, or its floor keeps winning — and a shell hosting declaring content should
 *   not also pass `minWidth`. Unmounting withdraws automatically, which is what restores the previous width when a sub-view closes.
 * - **Call it from content, never from the component that renders the *enclosing* `<Dialog>` (the shell).** The request lands on the
 *   nearest enclosing dialog, so a shell that declared for itself would widen the dialog it is nested inside rather than its own.
 *   Rendering a *nested* dialog alongside the content is fine — it doesn't enclose the hook call.
 * - **A floor above the host's `maxWidth` overflows it** — CSS `min-width` beats `max-width`, and the floor is deliberately not
 *   clamped to that cap (an `xl` floor under the default `maxWidth="lg"` relies on that). It is clamped to
 *   the viewport minus the paper's gutters, so it never overflows the screen. Below its breakpoint a raised floor steps down through
 *   the standard sizes (`sm` up to the declared one, each from its own breakpoint and clamped the same way), so it is never narrower
 *   than the default `sm` floor. Check the host's cap before declaring a floor wider than it.
 *
 * Outside a `<Dialog>` (e.g. a story rendering the content bare) this is a no-op.
 */
export const useDialogMinWidth = (minWidth: DialogMinWidth | undefined) => {
  const register = useContext(DialogMinWidthContext)
  const id = useId()

  // Layout, not passive: registration must commit before paint, or a content swap shows a frame at the outgoing width.
  useIsomorphicLayoutEffect(() => {
    register?.(id, minWidth)
    return () => register?.(id, undefined)
  }, [id, minWidth, register])
}
