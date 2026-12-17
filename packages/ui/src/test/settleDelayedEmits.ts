/**
 * Success toasts go through `eventBus.emitDelayed(500, …)`, the bus is shared by every story in a file, and the delay cannot be cancelled — so an
 * earlier story's toast can still be pending when a later play subscribes. A play that counts notifications settles past the delay before subscribing.
 * `useClick.tsx` takes its delay from the caller, so the constant cannot vouch for that site.
 */
export const LONGEST_EMIT_DELAY_MS = 500

export const settleDelayedEmits = () =>
  new Promise((resolve) => setTimeout(resolve, LONGEST_EMIT_DELAY_MS + 100))
