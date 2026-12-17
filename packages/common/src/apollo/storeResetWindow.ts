import { APOLLO_OPERATION_TIMEOUT_MS } from './apolloOperationTimeout.ts'

/**
 * Marks the window in which we are resetting or clearing the Apollo store, so that a query error arriving inside it can be classified as the reset's own abort without
 * reading the error at all.
 *
 * resetStore() and clearStore() cancel every in-flight query, and Apollo reports each cancellation to its observer as an InvariantError. Recognising that error by its text
 * alone leaves a host's health in the hands of a third party's strings, which a patch release can change. The host owns both calls, so a reset being in progress is something it
 * can know directly. Route every reset through trackStoreReset. isApolloNavigationError checks isStoreResetting() first, so every error arriving while the window is open, a
 * completed GraphQL response included, classifies as the reset's own abort; once it is closed, shape and then wording decide.
 *
 * Timing: the abort is delivered synchronously inside clearStore(), and React re-renders the erroring component within a microtask of it, while the promise trackStoreReset
 * holds open settles only after the refetch round trip (or, for clearStore, after the cache reset), so the window outlives the render that carries the abort. The window closes
 * when the reset settles or after APOLLO_OPERATION_TIMEOUT_MS, whichever comes first: a refetch that never settles would otherwise suppress every error for as long as it stalls.
 * The bound limits the window, not the request: the returned promise still settles with the reset's own outcome whenever that arrives. storeResetWindow.test.tsx in
 * @alienfast/ui measures the render timing against a real client.
 *
 * A counter, not a boolean: two overlapping resets (a tenant change racing a sign-out) must keep the window open until every one has settled or timed out, each call closing its
 * own share exactly once.
 *
 * subscribeStoreReset reports the window's own opening and closing, not each share: the close changes nothing in a mounted query's result, so a reader that classified an error
 * while the window was open learns it ended only through this.
 */
let inFlight = 0

const listeners = new Set<() => void>()

// A listener's exception is reported where the host reports uncaught errors, never thrown here: notify runs inside trackStoreReset before the reset starts
// and in close() after it settles, so a throw would strand the window open, skip the listeners after it, or replace the reset's own outcome.
const reportListenerError = (error: unknown) => {
  if (typeof reportError === 'function') reportError(error)
  else
    queueMicrotask(() => {
      throw error
    })
}

const notify = () => {
  for (const listener of [...listeners]) {
    try {
      listener()
    } catch (error) {
      reportListenerError(error)
    }
  }
}

export const isStoreResetting = (): boolean => inFlight > 0

export const subscribeStoreReset = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const trackStoreReset = <T>(reset: () => Promise<T>): Promise<T> => {
  inFlight += 1
  if (inFlight === 1) notify()
  let closed = false
  const close = () => {
    if (closed) return
    closed = true
    inFlight -= 1
    if (inFlight === 0) notify()
  }

  let pending: Promise<T>
  try {
    pending = reset()
  } catch (error) {
    close()
    throw error
  }
  const timer = setTimeout(close, APOLLO_OPERATION_TIMEOUT_MS)
  return pending.finally(() => {
    clearTimeout(timer)
    close()
  })
}
