// @vitest-environment jsdom

/**
 * Pins `MockedApollo`'s two jobs. Its mock link answers a mock in a microtask instead of MockLink's `setTimeout` task unless its `delay` is one a timer
 * really waits on, so the response lands before any deadline armed after the request falls due, and keeps everything else MockLink does. Its holds arm
 * once per mount, so a rerender keeps the gate a play is waiting on and a fresh mount re-closes a hold the previous mount released: holds are module-level
 * singletons in stories, so both failures are invisible to a story that never remounts.
 *
 * The result-function, error-before-result, raw-Infinity, maxUsageCount and invalid-mock arms exercise MockLink code the link delegates to untouched, so no
 * edit to its timer seam reddens them: they catch a reimplementation of the link, or an Apollo upgrade that changes what it delegates to.
 */
import { type ApolloClient, ApolloLink, gql, Observable } from '@apollo/client'
import { useApolloClient } from '@apollo/client/react'
import { MockLink } from '@apollo/client/testing'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MockedApollo } from './MockedApollo.tsx'
import { type ChainedLink, createResponseHold, type ResponseHold } from './responseHold.ts'

const HELD = gql`
  query Held {
    held
  }
`

const BY_ID = gql`
  query ById($id: Int!) {
    byId(id: $id)
  }
`

const heldMock = (extra: Partial<MockLink.MockedResponse> = {}): MockLink.MockedResponse => ({
  request: { query: HELD },
  result: { data: { held: 'value' } },
  ...extra,
})

// Absence samples only: on an unstalled loop an answer the arm does not withhold lands well inside this window, so a `false` is the arm's doing.
const settle = () => new Promise((resolve) => setTimeout(resolve, 50))

/** A link that answers every request with `data`, standing in for a caller-supplied `link`. */
const staticLink = (data: Record<string, unknown>) =>
  new ApolloLink(
    () =>
      new Observable((observer) => {
        observer.next({ data })
        observer.complete()
      }),
  )

/**
 * Schedules a `setImmediate` and a `setTimeout(0)`, then runs `start`, and resolves with whichever of the two tasks and the promise `start` returns settles
 * first. Only an answer delivered inside the request's own task beats both, so a delivery moved to either kind of later task loses.
 */
const raceTasks = (start: () => Promise<unknown>) => {
  const immediate = new Promise<string>((resolve) => setImmediate(() => resolve('immediate')))
  const timer = new Promise<string>((resolve) => setTimeout(() => resolve('timer'), 0))
  return Promise.race([immediate, timer, start().then(() => 'answer')])
}

interface MountOptions {
  holds?: readonly ChainedLink[]
  link?: ApolloLink
  mockLinkDefaultOptions?: MockLink.DefaultOptions
  mocks?: MockLink.MockedResponse[]
  showWarnings?: boolean
}

/** Mounts `MockedApollo` with a fresh `holds` array each render, as a story decorator does, and hands back the mounted client. */
const mount = ({
  holds,
  link,
  mockLinkDefaultOptions,
  mocks = [heldMock()],
  showWarnings = false,
}: MountOptions = {}) => {
  let client: ApolloClient | undefined
  const Probe = () => {
    client = useApolloClient()
    return null
  }
  const element = () => (
    <MockedApollo
      holds={holds}
      link={link}
      mockLinkDefaultOptions={mockLinkDefaultOptions}
      mocks={mocks}
      showWarnings={showWarnings}
    >
      <Probe />
    </MockedApollo>
  )
  const view = render(element())
  return {
    client: () => {
      if (!client) throw new Error('Probe did not render')
      return client
    },
    rerender: () => view.rerender(element()),
    unmount: view.unmount,
  }
}

const queryHeld = (client: ApolloClient) => client.query({ fetchPolicy: 'no-cache', query: HELD })

/**
 * Sends the held operation and reports, through the returned getter, whether its answer has arrived. A request still pending when the test unmounts is torn
 * down with the client, so its rejection is not the test's to observe.
 */
const send = (client: ApolloClient) => {
  let answered = false
  queryHeld(client).then(
    () => {
      answered = true
    },
    () => {},
  )
  return () => answered
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('MockedApollo mock link', () => {
  // One row per resolved-delay class a timer would run at once: undefined, 0, NaN, negative, a fraction below 1, Infinity, and (by wrapping) more than 2^31-1.
  it.each([
    ['no delay', undefined],
    ['delay 0', 0],
    ['a delay function returning 0', () => 0],
    ['a delay function returning Infinity', () => Number.POSITIVE_INFINITY],
    ['a delay function returning NaN', () => Number.NaN],
    ['a delay function returning a negative number', () => -5],
    ['a delay function returning a fraction below 1', () => 0.5],
    ['a delay function returning more than 2^31-1', () => 2_147_483_648],
  ])(
    'answers a mock with %s ahead of a setTimeout(0) and a setImmediate scheduled before the request',
    async (_, delay) => {
      const { client } = mount({ mocks: [heldMock({ delay })] })
      const setTimeoutBefore = globalThis.setTimeout

      expect(await raceTasks(() => queryHeld(client()))).toBe('answer')
      expect(globalThis.setTimeout).toBe(setTimeoutBefore)
    },
  )

  it('answers a mock ahead of the tasks when mockLinkDefaultOptions names an undefined delay', async () => {
    const { client } = mount({ mockLinkDefaultOptions: { delay: undefined } })

    expect(await raceTasks(() => queryHeld(client()))).toBe('answer')
  })

  it('gives a mock with no delay the delay mockLinkDefaultOptions names, on its timer', async () => {
    vi.useFakeTimers()
    const { client } = mount({ mockLinkDefaultOptions: { delay: 100 } })
    const answered = send(client())

    await vi.advanceTimersByTimeAsync(99)
    expect(answered()).toBe(false)

    await vi.advanceTimersByTimeAsync(1)
    expect(answered()).toBe(true)
  })

  it.each([
    [true, 1],
    [false, 0],
  ])(
    'with showWarnings %s warns of an unmatched request %s time(s)',
    async (showWarnings, warnings) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { client } = mount({ mocks: [], showWarnings })

      await expect(queryHeld(client())).rejects.toThrow('No more mocked responses')

      const unmatched = warn.mock.calls.filter(([message]) =>
        String(message).includes('No more mocked responses'),
      )
      expect(unmatched).toHaveLength(warnings)
    },
  )

  it('resolves a delay function when the request reaches the link, and delivers the result later', async () => {
    const events: string[] = []
    const probe: ChainedLink = {
      link: new ApolloLink((operation, forward) => {
        const upstream = forward(operation)
        events.push('returned')
        return upstream
      }),
    }
    const delay = vi.fn(() => {
      events.push('delay')
      return 0
    })
    const result = vi.fn(() => {
      events.push('result')
      return { data: { held: 'value' } }
    })
    const { client } = mount({ holds: [probe], mocks: [heldMock({ delay, result })] })

    await queryHeld(client())

    expect(events).toEqual(['delay', 'returned', 'result'])
  })

  it('calls a result function with the request variables at delivery', async () => {
    const result = vi.fn((variables: { id: number }) => ({ data: { byId: variables.id * 2 } }))
    const { client } = mount({
      mocks: [{ request: { query: BY_ID, variables: { id: 4 } }, result }],
    })

    const { data } = await client().query({
      fetchPolicy: 'no-cache',
      query: BY_ID,
      variables: { id: 4 },
    })

    expect(data).toEqual({ byId: 8 })
    expect(result).toHaveBeenCalledExactlyOnceWith({ id: 4 })
  })

  it('delivers an error ahead of a result', async () => {
    const { client } = mount({ mocks: [heldMock({ error: new Error('boom') })] })

    await expect(queryHeld(client())).rejects.toThrow('boom')
  })

  it('does not deliver to a subscriber that left before the microtask', async () => {
    const result = vi.fn(() => ({ data: { held: 'value' } }))
    const leaver: ChainedLink = {
      link: new ApolloLink(
        (operation, forward) =>
          new Observable(() => {
            forward(operation).subscribe({}).unsubscribe()
          }),
      ),
    }
    const { client } = mount({ holds: [leaver], mocks: [heldMock({ result })] })

    send(client())
    await settle()

    expect(result).not.toHaveBeenCalled()
  })

  it.each([1, 100, 2_147_483_647])('keeps a delay of %s on its timer', async (delay) => {
    vi.useFakeTimers()
    const { client } = mount({ mocks: [heldMock({ delay })] })
    const answered = send(client())

    await vi.advanceTimersByTimeAsync(delay - 1)
    expect(answered()).toBe(false)

    await vi.advanceTimersByTimeAsync(1)
    expect(answered()).toBe(true)
  })

  it('hands a timer a downstream observer sets during an error delivery to the real setTimeout', async () => {
    let handle: ReturnType<typeof setTimeout> | undefined
    const fired = vi.fn()
    const downstream: ChainedLink = {
      link: new ApolloLink(
        (operation, forward) =>
          new Observable((observer) => {
            const subscription = forward(operation).subscribe({
              error: (error) => {
                handle = setTimeout(() => fired(), 0)
                observer.error(error)
              },
            })
            return () => subscription.unsubscribe()
          }),
      ),
    }
    const { client } = mount({ holds: [downstream], mocks: [{ request: { query: HELD } }] })

    await expect(queryHeld(client())).rejects.toThrow('Mocked response should contain either')

    expect(handle).toBeDefined()
    clearTimeout(handle)
    await settle()
    expect(fired).not.toHaveBeenCalled()
  })

  it('redirects only the first timer made while MockLink subscribes', async () => {
    let first: ReturnType<typeof setTimeout> | undefined
    let second: ReturnType<typeof setTimeout> | undefined
    const secondFired = vi.fn()
    vi.spyOn(MockLink.prototype, 'request').mockReturnValue(
      new Observable((observer) => {
        first = setTimeout(() => {
          observer.next({ data: { held: 'value' } })
          observer.complete()
        }, 0)
        second = setTimeout(() => secondFired(), 0)
      }),
    )
    const { client } = mount()

    await queryHeld(client())

    expect(first).toBeUndefined()
    expect(second).toBeDefined()
    clearTimeout(second)
    await settle()
    expect(secondFired).not.toHaveBeenCalled()
  })

  it('still parks a raw Infinity delay', async () => {
    const { client } = mount({ mocks: [heldMock({ delay: Number.POSITIVE_INFINITY })] })
    const answered = send(client())

    await settle()
    expect(answered()).toBe(false)
  })

  it('spends maxUsageCount per request, then reports no more mocked responses', async () => {
    const { client } = mount({ mocks: [heldMock({ maxUsageCount: 2 })] })

    await queryHeld(client())
    await queryHeld(client())
    await expect(queryHeld(client())).rejects.toThrow('No more mocked responses')
  })

  it('rejects a mock with neither result nor error', async () => {
    const { client } = mount({ mocks: [{ request: { query: HELD } }] })

    await expect(queryHeld(client())).rejects.toThrow('Mocked response should contain either')
  })

  it('uses an explicit link when there are no holds, and ignores mocks', async () => {
    const link = staticLink({ held: 'from link' })
    const { client } = mount({ link })

    const { data } = await queryHeld(client())

    expect(data).toEqual({ held: 'from link' })
  })

  it('refuses holds together with a link', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const link = staticLink({})

    expect(() =>
      render(
        <MockedApollo holds={[createResponseHold('Held')]} link={link}>
          <div />
        </MockedApollo>,
      ),
    ).toThrow('pass `holds` or `link`, not both')
    consoleError.mockRestore()
  })
})

describe('MockedApollo holds', () => {
  const mountHeld = (hold: ResponseHold) => mount({ holds: [hold] })

  it('releases a request held across a rerender', async () => {
    const hold = createResponseHold('Held')
    const mounted = mountHeld(hold)

    const answered = send(mounted.client())
    await settle()
    expect(answered()).toBe(false)

    mounted.rerender()
    hold.release()
    await vi.waitFor(() => expect(answered()).toBe(true))
  })

  it('answers a released request ahead of a setTimeout(0) and a setImmediate scheduled before the release', async () => {
    const hold = createResponseHold('Held')
    const mounted = mountHeld(hold)
    const answer = queryHeld(mounted.client())
    await settle()

    expect(
      await raceTasks(() => {
        hold.release()
        return answer
      }),
    ).toBe('answer')
  })

  it('re-closes a gate a previous mount released', async () => {
    const hold = createResponseHold('Held')
    const first = mountHeld(hold)
    const firstAnswered = send(first.client())
    hold.release()
    await vi.waitFor(() => expect(firstAnswered()).toBe(true))
    first.unmount()

    const second = mountHeld(hold)
    const answered = send(second.client())
    await settle()
    expect(answered()).toBe(false)

    hold.release()
    await vi.waitFor(() => expect(answered()).toBe(true))
  })

  it('resets the hold arrival index on a fresh mount', async () => {
    const hold = createResponseHold('Held', (_, index) => index === 0)
    const first = mountHeld(hold)
    const firstAnswered = send(first.client())
    hold.release()
    await vi.waitFor(() => expect(firstAnswered()).toBe(true))
    first.unmount()

    const second = mountHeld(hold)
    const answered = send(second.client())
    await settle()
    expect(answered()).toBe(false)

    hold.release()
    await vi.waitFor(() => expect(answered()).toBe(true))
  })
})
