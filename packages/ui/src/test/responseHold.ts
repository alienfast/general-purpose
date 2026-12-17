/**
 * Parks a mocked operation's response until a story's play releases it, so an assertion about the in-flight window (a
 * disabled button, a pending label) observes a window the play controls. A fixed MockLink `delay` bounds that window by wall
 * clock instead, and a main-thread stall under CI load longer than the delay closes it before the assertion runs. MockLink's
 * only way to park a response, `delay: Number.POSITIVE_INFINITY`, can never be released.
 *
 * Pass holds to `MockedApollo`'s `holds` prop, which chains their links ahead of its MockLink and arms each once per mount.
 * `createRequestTap` shares the prop for a play step that must happen as a request arrives rather than after a wait, and
 * `createReadTracker` for counting the reads a write sends.
 */
import { ApolloLink, Observable } from '@apollo/client'

/** What `MockedApollo`'s `holds` prop chains ahead of its MockLink: the link, and the reset it runs once per mount when the link keeps state. */
export interface ChainedLink {
  readonly link: ApolloLink
  readonly arm?: () => void
}

/** Chooses which arrivals of the hold's operation are parked; `index` counts this hold's arrivals for it since the last `arm()`. */
export type ResponseHoldSelector = (operation: ApolloLink.Operation, index: number) => boolean

export interface ResponseHold extends ChainedLink {
  /**
   * Lets every held request, and any selected one that arrives later, through to the next link. Throws when this hold has held nothing since
   * the last `arm()`, so a misspelled or stale operation name fails loudly instead of letting the request through unheld to answer on its own.
   */
  readonly release: () => void
  /**
   * `release()` for a story's teardown: lets through whatever this hold has held since the last `arm()`, and does nothing when it held nothing, since a
   * teardown runs after plays that never reached the held request. A write left held is still out when its
   * story ends, so a client timeout on it can fire while a later story in the same file is running.
   */
  readonly releaseIfHeld: () => void
  /** Arms a fresh gate and resets the arrival index. `MockedApollo` calls it once per mount, so a rerender keeps the gate a play holds. */
  readonly arm: () => void
}

/**
 * Runs `onRequest` synchronously as each `operationName` request reaches this link, then forwards it untouched. It exists for a step that must
 * land between a request's dispatch and any timer the dispatch started, such as lapsing a claim before a client timeout fires: the request
 * reaches the link in the same microtask chain as the click that sent it, so no timer task can run first and a stall in the play cannot
 * reorder the two. A step the play takes after awaiting anything runs on the play's clock instead, and a stall can slip past a timer there.
 */
export const createRequestTap = (
  operationName: string,
  onRequest: (operation: ApolloLink.Operation) => void,
): ChainedLink => ({
  link: new ApolloLink((operation, forward) => {
    if (operation.operationName === operationName) onRequest(operation)
    return forward(operation)
  }),
})

/** Counts the arrivals of one operation at the link, so a play asserts the re-reads a write started and not the page's mount read. */
export interface ReadTracker extends ChainedLink {
  /** Starts counting from here: called after the mount read arrived and before the write whose reads the play counts. */
  mark: () => void
  sinceMark: () => number
}

/** Tracks the arrivals of `operationName` that `accepts` (all by default). Armed once per mount by `MockedApollo`, which resets the count. */
export const createReadTracker = (
  operationName: string,
  accepts: (operation: ApolloLink.Operation) => boolean = () => true,
): ReadTracker => {
  let total = 0
  let marked = 0
  const tap = createRequestTap(operationName, (operation) => {
    if (accepts(operation)) total += 1
  })
  return {
    arm: () => {
      total = 0
      marked = 0
    },
    link: tap.link,
    mark: () => {
      marked = total
    },
    sinceMark: () => total - marked,
  }
}

/**
 * Holds `operationName`'s requests that `select` accepts — every one when `select` is omitted — and forwards the rest at once.
 * Holds stack: each forwards what it does not select to the next link, so several holds on one operation, each with its own
 * selector, release in whatever order the play chooses. A later hold only sees a request once every earlier hold has let it
 * through, and only then counts it toward its own `index`.
 *
 * A held request reaches the next link only on release, so the MockLink behind it matches its mock, spends `maxUsageCount`, and
 * runs any `delay` or `result` function then, not on arrival — and a request torn down while held never consumes its mock. The mock then answers in a
 * microtask of the release unless its `delay` resolves to a whole wait from 1ms to 2^31-1ms, which still waits on its timer after it.
 */
export const createResponseHold = (
  operationName: string,
  select?: ResponseHoldSelector,
): ResponseHold => {
  const newGate = () => {
    let open = () => {}
    const opened = new Promise<void>((resolve) => {
      open = resolve
    })
    return { open, opened }
  }
  let gate = newGate()
  let arrivals = 0
  let held = false

  // The gate is read when a request arrives, not when the link is built, so a double `arm()` before any request is harmless.
  const link = new ApolloLink((operation, forward) => {
    if (operation.operationName !== operationName) return forward(operation)
    const index = arrivals++
    if (select && !select(operation, index)) return forward(operation)
    const { opened } = gate
    return new Observable((observer) => {
      held = true
      let torn = false
      let unsubscribe = () => {}
      void opened.then(() => {
        if (torn) return
        try {
          const subscription = forward(operation).subscribe({
            complete: () => observer.complete(),
            error: (error) => observer.error(error),
            next: (result) => observer.next(result),
          })
          unsubscribe = () => subscription.unsubscribe()
        } catch (error) {
          observer.error(error)
        }
      })
      return () => {
        torn = true
        unsubscribe()
      }
    })
  })

  return {
    arm: () => {
      gate = newGate()
      arrivals = 0
      held = false
    },
    link,
    release: () => {
      if (!held)
        throw new Error(
          `createResponseHold('${operationName}'): release() found no held request; check the operation name and selector`,
        )
      gate.open()
    },
    releaseIfHeld: () => {
      if (held) gate.open()
    },
  }
}

/**
 * Sends the arrival of `operationName` at zero-based `index` on at once, so the mocks answer it with what the server holds then, but keeps that answer
 * back until `release()`: an answer that was current when it was taken and is stale by the time it lands. `createResponseHold` cannot stand in, since it
 * holds the request and the mocks would answer it with what the server holds at release.
 */
export const createAnswerHold = (operationName: string, index: number): ResponseHold => {
  let arrivals = 0
  let held = false
  let flush = () => {}
  return {
    arm: () => {
      arrivals = 0
      held = false
      flush = () => {}
    },
    link: new ApolloLink((operation, forward) => {
      if (operation.operationName !== operationName || arrivals++ !== index) {
        return forward(operation)
      }
      return new Observable((observer) => {
        held = true
        const withheld: (() => void)[] = []
        let released = false
        const deliver = (send: () => void) => (released ? send() : withheld.push(send))
        const subscription = forward(operation).subscribe({
          complete: () => deliver(() => observer.complete()),
          error: (error) => deliver(() => observer.error(error)),
          next: (result) => deliver(() => observer.next(result)),
        })
        flush = () => {
          released = true
          for (const send of withheld.splice(0)) send()
        }
        return () => subscription.unsubscribe()
      })
    }),
    release: () => {
      if (!held)
        throw new Error(`createAnswerHold('${operationName}'): release() found no held answer`)
      flush()
    },
    releaseIfHeld: () => {
      if (held) flush()
    },
  }
}
