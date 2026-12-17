/**
 * Pins the hold contract story plays code against: selection by index and variables, re-arming, stacking, teardown, what a released request delivers to
 * its subscriber, and the `release()` guard against a hold that held nothing — plus the answer hold, which takes an answer at once and withholds its delivery, and
 * the request tap, which observes an operation's arrival without parking it.
 */
import { ApolloClient, ApolloLink, gql, InMemoryCache, Observable } from '@apollo/client'
import { describe, expect, it } from 'vitest'

import {
  type ChainedLink,
  createAnswerHold,
  createRequestTap,
  createResponseHold,
} from './responseHold.ts'

const HELD = gql`
  mutation Held($label: String) {
    held(label: $label)
  }
`
const OTHER = gql`
  query Other {
    other
  }
`

interface Arrival {
  label: string | undefined
  operationName: string | undefined
}

const RESULT = { data: { ok: true } }

/** Chains the holds ahead of a terminal link that records what reaches it and, unless `respond` says otherwise, answers at once. */
const harness = (
  holds: ChainedLink[],
  respond: (operation: ApolloLink.Operation) => Observable<ApolloLink.Result> = () =>
    new Observable((observer) => {
      observer.next(RESULT)
      observer.complete()
    }),
) => {
  const reached: Arrival[] = []
  const answered: string[] = []
  const received: unknown[] = []
  const errors: unknown[] = []
  const terminal = new ApolloLink((operation) => {
    reached.push({ label: operation.variables.label, operationName: operation.operationName })
    return respond(operation)
  })
  const link = ApolloLink.from([...holds.map((hold) => hold.link), terminal])
  const client = new ApolloClient({ cache: new InMemoryCache(), link })
  const send = (query = HELD, label?: string) =>
    ApolloLink.execute(link, { query, variables: { label } }, { client }).subscribe({
      complete: () => answered.push(label ?? 'unlabelled'),
      error: (error) => errors.push(error),
      next: (result) => received.push(result),
    })
  return { answered, errors, reached, received, send }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('createResponseHold', () => {
  it('holds every request of its operation until release, and forwards other operations at once', async () => {
    const hold = createResponseHold('Held')
    hold.arm()
    const { answered, reached, send } = harness([hold])

    send(OTHER, 'other')
    send(HELD, 'a')
    send(HELD, 'b')
    await settle()
    expect(answered).toEqual(['other'])

    hold.release()
    await settle()
    expect(answered).toEqual(['other', 'a', 'b'])
    expect(reached.map((r) => r.label)).toEqual(['other', 'a', 'b'])
  })

  it('forwards a request its selector rejects without waiting for release', async () => {
    const hold = createResponseHold('Held', (_, index) => index >= 1)
    hold.arm()
    const { answered, send } = harness([hold])

    send(HELD, 'mount')
    send(HELD, 'reread')
    await settle()
    expect(answered).toEqual(['mount'])

    hold.release()
    await settle()
    expect(answered).toEqual(['mount', 'reread'])
  })

  it('hands the selector the operation, so a hold can select by variables', async () => {
    const hold = createResponseHold('Held', (operation) => operation.variables.label === 'target')
    hold.arm()
    const { answered, send } = harness([hold])

    send(HELD, 'target')
    send(HELD, 'bystander')
    await settle()
    expect(answered).toEqual(['bystander'])
  })

  it('resets the arrival index and closes the gate on arm()', async () => {
    const hold = createResponseHold('Held', (_, index) => index >= 1)
    hold.arm()
    const { answered, send } = harness([hold])

    send(HELD, 'first')
    send(HELD, 'second')
    hold.release()
    await settle()
    expect(answered).toEqual(['first', 'second'])

    hold.arm()
    send(HELD, 'first-again')
    send(HELD, 'second-again')
    await settle()
    expect(answered).toEqual(['first', 'second', 'first-again'])
  })

  it('composes stacked holds on one operation, each released independently', async () => {
    const first = createResponseHold('Held', (operation) => operation.variables.label === 'one')
    const second = createResponseHold('Held', (operation) => operation.variables.label === 'two')
    first.arm()
    second.arm()
    const { answered, send } = harness([first, second])

    send(HELD, 'one')
    send(HELD, 'two')
    await settle()
    expect(answered).toEqual([])

    second.release()
    await settle()
    expect(answered).toEqual(['two'])

    first.release()
    await settle()
    expect(answered).toEqual(['two', 'one'])
  })

  it('never forwards a request whose subscription was torn down while held', async () => {
    const hold = createResponseHold('Held')
    hold.arm()
    const { reached, send } = harness([hold])

    send(HELD, 'abandoned').unsubscribe()
    hold.release()
    await settle()
    expect(reached).toEqual([])
  })

  it("delivers the next link's exact payload to the subscriber after release", async () => {
    const hold = createResponseHold('Held')
    hold.arm()
    const { answered, received, send } = harness([hold])

    send(HELD, 'a')
    await settle()
    expect(received).toEqual([])

    hold.release()
    await settle()
    expect(received).toEqual([RESULT])
    expect(answered).toEqual(['a'])
  })

  it("delivers the next link's terminal error to the subscriber as the same object", async () => {
    const boom = new Error('boom')
    const hold = createResponseHold('Held')
    hold.arm()
    const { answered, errors, send } = harness(
      [hold],
      () => new Observable((observer) => observer.error(boom)),
    )

    send(HELD, 'a')
    hold.release()
    await settle()
    expect(errors).toHaveLength(1)
    expect(errors[0]).toBe(boom)
    expect(answered).toEqual([])
  })

  it('surfaces a next link that throws synchronously as an error instead of hanging', async () => {
    const boom = new Error('sync throw')
    const hold = createResponseHold('Held')
    hold.arm()
    const { errors, send } = harness([hold], () => {
      throw boom
    })

    send(HELD, 'a')
    hold.release()
    await settle()
    expect(errors).toEqual([boom])
  })

  it('tears down the forwarded subscription when the subscriber unsubscribes after release', async () => {
    let tornDown = 0
    const hold = createResponseHold('Held')
    hold.arm()
    const { reached, send } = harness(
      [hold],
      () =>
        new Observable(() => () => {
          tornDown++
        }),
    )

    const subscription = send(HELD, 'a')
    hold.release()
    await settle()
    expect(reached).toHaveLength(1)
    expect(tornDown).toBe(0)

    subscription.unsubscribe()
    expect(tornDown).toBe(1)
  })

  it('passes a selected request that arrives after a release straight through', async () => {
    const hold = createResponseHold('Held')
    hold.arm()
    const { answered, send } = harness([hold])

    send(HELD, 'early')
    hold.release()
    await settle()
    expect(answered).toEqual(['early'])

    send(HELD, 'late')
    await settle()
    expect(answered).toEqual(['early', 'late'])
  })

  describe('release()', () => {
    it('throws, naming the operation, when the hold has held nothing since arm()', () => {
      const hold = createResponseHold('Held')
      hold.arm()
      expect(() => hold.release()).toThrow(/createResponseHold\('Held'\)/)
    })

    it('throws when every arrival was forwarded unselected or belonged to another operation', async () => {
      const hold = createResponseHold('Held', () => false)
      hold.arm()
      const { send } = harness([hold])

      send(HELD, 'unselected')
      send(OTHER, 'other')
      await settle()
      expect(() => hold.release()).toThrow(/createResponseHold\('Held'\)/)
    })

    it('does not throw on repeated calls once something was held, nor when the held request was torn down', () => {
      const hold = createResponseHold('Held')
      hold.arm()
      const { send } = harness([hold])

      send(HELD, 'a').unsubscribe()
      expect(() => {
        hold.release()
        hold.release()
      }).not.toThrow()
    })

    it('throws again after arm() until the new mount holds something', () => {
      const hold = createResponseHold('Held')
      hold.arm()
      const { send } = harness([hold])

      send(HELD, 'a')
      hold.release()
      hold.arm()
      expect(() => hold.release()).toThrow(/createResponseHold\('Held'\)/)

      send(HELD, 'b')
      expect(() => hold.release()).not.toThrow()
    })
  })
})

describe('createAnswerHold', () => {
  it('forwards the request at once so the answer is taken then, and delivers it only on release', async () => {
    let server = 'before'
    const hold = createAnswerHold('Held', 0)
    hold.arm()
    const { answered, received, reached, send } = harness(
      [hold],
      () =>
        new Observable((observer) => {
          observer.next({ data: { value: server } })
          observer.complete()
        }),
    )

    send(HELD, 'a')
    expect(reached.map((r) => r.label)).toEqual(['a'])
    server = 'after'
    await settle()
    expect(received).toEqual([])
    expect(answered).toEqual([])

    hold.release()
    expect(received).toEqual([{ data: { value: 'before' } }])
    expect(answered).toEqual(['a'])
  })

  it('passes an answer that arrives after release straight through', async () => {
    const hold = createAnswerHold('Held', 0)
    hold.arm()
    const respondLater: (() => void)[] = []
    const { answered, received, send } = harness(
      [hold],
      () =>
        new Observable((observer) => {
          respondLater.push(() => {
            observer.next(RESULT)
            observer.complete()
          })
        }),
    )

    send(HELD, 'a')
    hold.release()
    await settle()
    expect(received).toEqual([])

    respondLater[0]?.()
    expect(received).toEqual([RESULT])
    expect(answered).toEqual(['a'])
  })

  it('holds only the indexed arrival of its operation, counting no other operation', async () => {
    const hold = createAnswerHold('Held', 1)
    hold.arm()
    const { answered, send } = harness([hold])

    send(OTHER, 'other-1')
    send(HELD, 'zero')
    send(OTHER, 'other-2')
    send(HELD, 'one')
    send(HELD, 'two')
    await settle()
    expect(answered).toEqual(['other-1', 'zero', 'other-2', 'two'])

    hold.release()
    expect(answered).toEqual(['other-1', 'zero', 'other-2', 'two', 'one'])
  })

  it('resets the arrival index and the held state on arm()', async () => {
    const hold = createAnswerHold('Held', 1)
    const { answered, send } = harness([hold])
    hold.arm()

    send(HELD, 'mount')
    send(HELD, 'reread')
    await settle()
    expect(answered).toEqual(['mount'])
    hold.release()
    expect(answered).toEqual(['mount', 'reread'])

    hold.arm()
    expect(() => hold.release()).toThrow(/createAnswerHold\('Held'\)/)

    send(HELD, 'remount')
    send(HELD, 'reread-again')
    await settle()
    expect(answered).toEqual(['mount', 'reread', 'remount'])

    hold.release()
    expect(answered).toEqual(['mount', 'reread', 'remount', 'reread-again'])
  })

  describe('release()', () => {
    it('throws, naming the operation, when the hold has held nothing since arm()', () => {
      const hold = createAnswerHold('Held', 0)
      hold.arm()
      expect(() => hold.release()).toThrow(/createAnswerHold\('Held'\)/)
    })

    it('throws when no arrival was the indexed one of its operation', async () => {
      const hold = createAnswerHold('Held', 1)
      hold.arm()
      const { send } = harness([hold])

      send(HELD, 'zero')
      send(OTHER, 'other')
      await settle()
      expect(() => hold.release()).toThrow(/createAnswerHold\('Held'\)/)
    })
  })
})

describe('createRequestTap', () => {
  it('runs the callback synchronously on arrival, for its operation only, and still forwards every request', () => {
    const tapped: (string | undefined)[] = []
    const tap = createRequestTap('Held', (operation) => tapped.push(operation.variables.label))
    const { reached, send } = harness([tap])

    send(OTHER, 'other')
    expect(tapped).toEqual([])
    send(HELD, 'a')
    expect(tapped).toEqual(['a'])
    expect(reached.map((r) => r.label)).toEqual(['other', 'a'])
  })

  it("delivers the next link's payload to the subscriber unchanged, without waiting for anything", async () => {
    const tap = createRequestTap('Held', () => {})
    const { answered, received, send } = harness([tap])

    send(HELD, 'a')
    await settle()
    expect(received).toEqual([RESULT])
    expect(answered).toEqual(['a'])
  })
})
