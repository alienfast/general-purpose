/**
 * A `MockLink` that answers a mock in a microtask instead of a `setTimeout` task unless its delay is one a timer really waits on. MockLink answers every mock
 * inside `setTimeout(…, delay)`, `delay: 0` included, so a main-thread stall that covers the response timer and a play's `waitFor` deadline armed after it
 * lets the overdue deadline run before the render the response posts. A microtask delivery lands the response, and queues the render it posts, before any
 * later-armed deadline can become due.
 *
 * Delivery is MockLink's own code; only its timer is redirected. That depends on MockLink arming its one timer synchronously inside `subscribe`;
 * `MockedApollo.test.tsx` pins it against the installed Apollo.
 */
import { type ApolloLink, Observable } from '@apollo/client'
import { MockLink } from '@apollo/client/testing'

type SetTimeout = typeof globalThis.setTimeout

const MAX_TIMER_DELAY = 2_147_483_647

// A timer converts its delay to a 32-bit integer, so Infinity, NaN, a fraction below 1 and (by wrapping) a value above 2^31-1 can all run at once;
// only this range is a real wait.
const waitsOnTimer = (ms: number | undefined) =>
  ms !== undefined && ms >= 1 && ms <= MAX_TIMER_DELAY

export class MicrotaskMockLink extends MockLink {
  constructor(
    mockedResponses: ConstructorParameters<typeof MockLink>[0],
    options: MockLink.Options = {},
  ) {
    super(mockedResponses, {
      ...options,
      defaultOptions: { ...options.defaultOptions, delay: options.defaultOptions?.delay ?? 0 },
    })
  }

  override request(operation: ApolloLink.Operation): Observable<ApolloLink.Result> {
    const upstream = super.request(operation)
    return new Observable((observer) => {
      let live = true
      const realSetTimeout = globalThis.setTimeout
      // The swap ends at MockLink's own timer call or the first notification, whichever comes first, so nothing downstream of MockLink ever sees it.
      const closeWindow = () => {
        if (globalThis.setTimeout === redirect) globalThis.setTimeout = realSetTimeout
      }
      // The cast stands in for Node's `__promisify__` on `typeof setTimeout`, which a plain function lacks (TS2741).
      const redirect = ((
        callback: (...args: unknown[]) => void,
        ms?: number,
        ...args: unknown[]
      ) => {
        closeWindow()
        if (waitsOnTimer(ms)) return realSetTimeout(callback, ms, ...args)
        queueMicrotask(() => {
          if (live) callback(...args)
        })
        return undefined
      }) as SetTimeout
      const watched = {
        complete: () => {
          closeWindow()
          observer.complete()
        },
        error: (error: unknown) => {
          closeWindow()
          observer.error(error)
        },
        next: (result: ApolloLink.Result) => {
          closeWindow()
          observer.next(result)
        },
      }
      globalThis.setTimeout = redirect
      let subscription: ReturnType<typeof upstream.subscribe>
      try {
        subscription = upstream.subscribe(watched)
      } finally {
        closeWindow()
      }
      return () => {
        live = false
        subscription.unsubscribe()
      }
    })
  }
}
