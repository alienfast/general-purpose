import { createContext } from 'react'

/**
 * Whether the nearest enclosing house `<Dialog>` is open. MUI keeps a dialog's children mounted through its exit transition, so a child cannot tell a dismissed
 * dialog from a live one by being mounted: this is the one signal that says the host is closing. A ref, not state, because the readers are continuations that
 * resolve after a render (a write's answer), and a changing value would re-render every consumer on open and close.
 *
 * The default, for content rendered outside any `<Dialog>`, is a ref that always reads open, so such content is judged by its own mount alone.
 */
export const DialogOpenContext = createContext<{ readonly current: boolean }>({ current: true })
