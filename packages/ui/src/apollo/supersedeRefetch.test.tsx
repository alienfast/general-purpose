// @vitest-environment jsdom

/**
 * Pins the superseding refresh's contract through `refetchAfterWrite` and `refetchWatcherAfterWrite`, and reproduces
 * the Apollo behavior it depends on: a plain refresh or one-off read joins an identical in-flight request, and a
 * reobserve aborts the request it replaces.
 */

import { trackStoreReset } from '@alienfast/common/apollo/storeResetWindow'
import {
  ApolloClient,
  ApolloLink,
  gql,
  InMemoryCache,
  type ObservableQuery,
  type TypedDocumentNode,
} from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { MockLink } from '@apollo/client/testing'
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { isCacheStale, markStaleCache } from './staleCache.ts'

vi.mock('@sentry/nextjs', () => import('../test/mockSentryCapture.ts'))

vi.mock('@alienfast/logger', () => import('../test/mockLogger.ts'))

vi.mock('./usePolling.tsx', () => import('../test/mockUsePolling.ts'))

import { createAnswerHold, createReadTracker, createResponseHold } from '../test/responseHold.ts'
import { refetchAfterWrite, refetchWatcherAfterWrite, watchersOf } from './supersedeRefetch.ts'
import { useQuery } from './useQuery.tsx'

interface Probe {
  __typename: 'Probe'
  id: number
  label: string
}
interface ProbeQuery {
  probe: Probe
}
interface ProbeVariables {
  id: number
}

const PROBE: TypedDocumentNode<ProbeQuery, ProbeVariables> = gql`
  query SupersedeProbe($id: Int!) {
    probe(id: $id) {
      id
      label
    }
  }
`

// The operation declares its own default, which Apollo merges into the variables an ObservableQuery reports.
const DEFAULTED: TypedDocumentNode<ProbeQuery, Partial<ProbeVariables>> = gql`
  query SupersedeDefaulted($id: Int = 1) {
    probe(id: $id) {
      id
      label
    }
  }
`

const ID = 1
const OTHER_ID = 2
// Longer than the test timeout, so an answer held this long never lands inside a test.
const HELD_MS = 60_000

// Counted at SEND time, so a request that joins an in-flight one never counts. MockLink calls `delay` only once a mock
// matches, so an arm asserting a request was NOT sent needs a spare mock for it to take.
const sends: Record<string, number> = {}
const sent = (name: string) => sends[name] ?? 0

const probe = (label: string, id = ID): Probe => ({ __typename: 'Probe', id, label })

const queryMock = (
  query: TypedDocumentNode<ProbeQuery, ProbeVariables>,
  label: string,
  delay = 0,
  id = ID,
  entityId = id,
): MockLink.MockedResponse<ProbeQuery> => ({
  // A function delay escapes MockLink's `Infinity` short-circuit, so a held answer stays held.
  delay: () => {
    const name = `probe${id === ID ? '' : id}`
    sends[name] = (sends[name] ?? 0) + 1
    return delay
  },
  maxUsageCount: 1,
  request: { query, variables: { id } },
  result: { data: { probe: probe(label, entityId) } },
})

const failingProbeMock = (delay = 0): MockLink.MockedResponse<ProbeQuery> => ({
  delay: () => {
    sends.probe = (sends.probe ?? 0) + 1
    return delay
  },
  error: new Error('refetch boom'),
  maxUsageCount: 1,
  request: { query: PROBE, variables: { id: ID } },
})

let client: ApolloClient | undefined

const makeClient = (mocks: MockLink.MockedResponse[], ...links: ApolloLink[]) => {
  client = new ApolloClient({
    cache: new InMemoryCache(),
    link: ApolloLink.from([...links, new MockLink(mocks)]),
  })
  return client
}

afterEach(() => {
  cleanup()
  client?.stop()
  client = undefined
  for (const key of Object.keys(sends)) delete sends[key]
})

type WatchPolicy =
  | 'cache-and-network'
  | 'cache-first'
  | 'cache-only'
  | 'network-only'
  | 'no-cache'
  | 'standby'

const Watcher = ({
  fetchPolicy,
  id = ID,
  nextFetchPolicy,
  query,
  testId,
}: {
  fetchPolicy?: WatchPolicy
  id?: number
  nextFetchPolicy?: WatchPolicy
  query: TypedDocumentNode<ProbeQuery, ProbeVariables>
  testId: string
}) => {
  const { data } = useQuery(query, {
    fetchPolicy,
    nextFetchPolicy,
    throwError: false,
    variables: { id },
  })
  return <span data-testid={testId}>{data?.probe.label ?? ''}</span>
}

// A watcher's page subscribes through a pipe, so the page's own subscription is out of reach; the observers on the watcher's subject are what a page
// leaving removes, while a hold taken by a superseding refresh stays.
const observerCount = (watcher: ObservableQuery) => {
  const subject: unknown = Reflect.get(watcher, 'subject')
  if (
    typeof subject !== 'object' ||
    subject === null ||
    !('observers' in subject) ||
    !Array.isArray(subject.observers)
  ) {
    throw new Error('expected the watcher to keep its observers on a subject')
  }
  return subject.observers.length
}

// `useQuery` withdraws its observer from a timer the unmount queues, so the page has left once a timer queued after the unmount has run. The wait is
// unpinned by Apollo, so a page that has not left fails here, not in the assertion that relied on it.
const leavePage = async (unmount: () => void) => {
  if (!client) throw new Error('leavePage needs the client makeClient built')
  const watchers = [...client.getObservableQueries('all')]
  const countObservers = () =>
    watchers.reduce((total, watcher) => total + observerCount(watcher), 0)
  const before = countObservers()
  unmount()
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  expect(countObservers()).toBeLessThan(before)
}

const label = (testId: string) => screen.getByTestId(testId).textContent

const outcome = async (promise: Promise<unknown>) =>
  promise.then(
    () => 'resolved',
    (error: unknown) => (error instanceof Error ? error.name : 'rejected'),
  )

const watcherOf = (activeClient: ApolloClient) => {
  const [watcher] = [...activeClient.getObservableQueries([PROBE])]
  if (!watcher) throw new Error('expected a mounted SupersedeProbe watcher')
  return watcher
}

const DESCRIPTOR = [{ query: PROBE, variables: { id: ID } }]

const stale = (activeClient: ApolloClient) => isCacheStale(activeClient, PROBE, { id: ID })

const seedProbe = (activeClient: ApolloClient) =>
  activeClient.writeQuery({ data: { probe: probe('Pre') }, query: PROBE, variables: { id: ID } })

const renderWatcher = (activeClient: ApolloClient) =>
  render(
    <ApolloProvider client={activeClient}>
      <Watcher query={PROBE} testId="probe" />
    </ApolloProvider>,
  )

// A re-read of one page's watcher after a write, issued while that watcher's own request is still in flight, must send its
// own request and answer with it. With queryDeduplication on, the watcher's `refetch()` joins the in-flight request and
// answers with its pre-write result.
describe('a post-write re-read of a useQuery watcher — reproduction', () => {
  it("sends its own request and lands its answer while the watcher's request is in flight", async () => {
    const activeClient = makeClient([queryMock(PROBE, 'Stale', HELD_MS), queryMock(PROBE, 'Fresh')])
    renderWatcher(activeClient)
    await waitFor(() => expect(sends.probe).toBe(1))

    const reread = refetchWatcherAfterWrite(activeClient, watcherOf(activeClient))
    await waitFor(() => expect(sends.probe).toBe(2))

    expect((await reread).data?.probe.label).toBe('Fresh')
    await waitFor(() => expect(label('probe')).toBe('Fresh'))
  })
})

describe('the policy a superseding re-read reobserves with', () => {
  const renderWithPolicy = (activeClient: ApolloClient, fetchPolicy: WatchPolicy) =>
    render(
      <ApolloProvider client={activeClient}>
        <Watcher fetchPolicy={fetchPolicy} query={PROBE} testId="probe" />
      </ApolloProvider>,
    )

  const reobservedPolicy = async (activeClient: ApolloClient) => {
    const reobserve = vi.spyOn(watcherOf(activeClient), 'reobserve')
    // The answer is held, so the re-read is not awaited; the test ends and the client stops it.
    refetchAfterWrite(activeClient, [PROBE]).catch(() => undefined)
    await waitFor(() => expect(sends.probe).toBe(2))
    const [options] = reobserve.mock.calls[0] ?? []
    return options?.fetchPolicy
  }

  it.each([
    ['cache-first', 'cache-and-network'],
    ['cache-and-network', 'cache-and-network'],
    ['network-only', 'network-only'],
    ['no-cache', 'no-cache'],
  ] as const)(
    'reobserves a %s watcher still waiting for its first answer as %s',
    async (policy, expected) => {
      const activeClient = makeClient([
        queryMock(PROBE, 'Stale', HELD_MS),
        queryMock(PROBE, 'Fresh', HELD_MS),
      ])
      renderWithPolicy(activeClient, policy)
      await waitFor(() => expect(sends.probe).toBe(1))

      expect(await reobservedPolicy(activeClient)).toBe(expected)
    },
  )

  it.each([
    ['cache-first', 'cache-and-network'],
    ['cache-and-network', 'cache-and-network'],
    ['network-only', 'cache-and-network'],
    ['no-cache', 'no-cache'],
  ] as const)('reobserves a %s watcher already showing data as %s', async (policy, expected) => {
    const activeClient = makeClient([
      queryMock(PROBE, 'Initial'),
      queryMock(PROBE, 'Fresh', HELD_MS),
    ])
    renderWithPolicy(activeClient, policy)
    await waitFor(() => expect(label('probe')).toBe('Initial'))

    expect(await reobservedPolicy(activeClient)).toBe(expected)
  })

  it('paints nothing from the cache for a network-only watcher still waiting for its first answer', async () => {
    const freshAnswer = createAnswerHold('SupersedeProbe', 1)
    const activeClient = makeClient(
      [queryMock(PROBE, 'Stale', HELD_MS), queryMock(PROBE, 'Fresh')],
      freshAnswer.link,
    )
    seedProbe(activeClient)
    renderWithPolicy(activeClient, 'network-only')
    await waitFor(() => expect(sends.probe).toBe(1))

    const reread = refetchAfterWrite(activeClient, [PROBE])
    await waitFor(() => expect(sends.probe).toBe(2))
    expect(label('probe')).toBe('')

    freshAnswer.release()
    await reread
    await waitFor(() => expect(label('probe')).toBe('Fresh'))
  })

  it('hands the watcher its own policy back once the re-read is dispatched', async () => {
    const activeClient = makeClient([queryMock(PROBE, 'Stale', HELD_MS), queryMock(PROBE, 'Fresh')])
    renderWithPolicy(activeClient, 'network-only')
    await waitFor(() => expect(sends.probe).toBe(1))

    await refetchAfterWrite(activeClient, [PROBE])

    expect(watcherOf(activeClient).options.fetchPolicy).toBe('network-only')
  })
})

describe("Apollo's one-off client.query against a watcher's in-flight request", () => {
  it('joins the in-flight request under network-only', async () => {
    const activeClient = makeClient([queryMock(PROBE, 'Stale', HELD_MS), queryMock(PROBE, 'Spare')])
    renderWatcher(activeClient)
    await waitFor(() => expect(sends.probe).toBe(1))

    activeClient
      .query({ fetchPolicy: 'network-only', query: PROBE, variables: { id: ID } })
      .catch(() => undefined)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })

    expect(sends.probe).toBe(1)
  })

  it('sends its own request and resolves with its answer when it opts out of deduplication', async () => {
    const activeClient = makeClient([queryMock(PROBE, 'Stale', HELD_MS), queryMock(PROBE, 'Fresh')])
    renderWatcher(activeClient)
    await waitFor(() => expect(sends.probe).toBe(1))

    const read = await activeClient.query({
      context: { queryDeduplication: false },
      fetchPolicy: 'network-only',
      query: PROBE,
      variables: { id: ID },
    })

    expect(sends.probe).toBe(2)
    expect(read.data?.probe.label).toBe('Fresh')
  })
})

describe("Apollo's reobserve, which the superseding refresh depends on", () => {
  it('rejects a superseded request with an AbortError, the name the refresh tolerates', async () => {
    const activeClient = makeClient([
      queryMock(PROBE, 'Initial'),
      queryMock(PROBE, 'Stale', HELD_MS),
      queryMock(PROBE, 'Fresh'),
    ])
    renderWatcher(activeClient)
    await waitFor(() => expect(label('probe')).toBe('Initial'))
    const watcher = watcherOf(activeClient)
    const reobserve = () =>
      watcher.reobserve({
        context: { queryDeduplication: false },
        fetchPolicy: 'cache-and-network',
      })

    const superseded = reobserve()
    await waitFor(() => expect(sends.probe).toBe(2))
    await reobserve()
    await expect(superseded).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('refetchAfterWrite', () => {
  it('resolves an awaited refresh that a later refresh supersedes', async () => {
    const activeClient = makeClient([
      queryMock(PROBE, 'Initial'),
      queryMock(PROBE, 'Stale', HELD_MS),
      queryMock(PROBE, 'Fresh'),
    ])
    renderWatcher(activeClient)
    await waitFor(() => expect(label('probe')).toBe('Initial'))

    const first = refetchAfterWrite(activeClient, [PROBE])
    await waitFor(() => expect(sends.probe).toBe(2))
    await refetchAfterWrite(activeClient, [PROBE])

    expect(await outcome(first)).toBe('resolved')
    await waitFor(() => expect(label('probe')).toBe('Fresh'))
  })

  it('rejects an awaited refresh whose request genuinely fails', async () => {
    const activeClient = makeClient([queryMock(PROBE, 'Initial'), failingProbeMock()])
    renderWatcher(activeClient)
    await waitFor(() => expect(label('probe')).toBe('Initial'))

    await expect(refetchAfterWrite(activeClient, [PROBE])).rejects.toThrow('refetch boom')
    expect(stale(activeClient)).toBe(false)
  })

  it('marks the query stale when a watching page keeps the failed refresh beside its data', async () => {
    const activeClient = makeClient([queryMock(PROBE, 'Initial'), failingProbeMock()])
    const { result } = renderHook(
      () => useQuery(PROBE, { keepDataOnError: true, variables: { id: ID } }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <ApolloProvider client={activeClient}>{children}</ApolloProvider>
        ),
      },
    )
    await waitFor(() => expect(result.current.data?.probe.label).toBe('Initial'))

    await expect(refetchAfterWrite(activeClient, [PROBE])).rejects.toThrow('refetch boom')

    await waitFor(() => expect(result.current.error?.message).toBe('refetch boom'))
    expect(result.current.data?.probe.label).toBe('Initial')
    expect(stale(activeClient)).toBe(true)
  })

  it('writes the fresh answer to the cache when no page is watching a descriptor', async () => {
    const activeClient = makeClient([queryMock(PROBE, 'Fresh')])

    await refetchAfterWrite(activeClient, DESCRIPTOR)

    expect(activeClient.readQuery({ query: PROBE, variables: { id: ID } })?.probe.label).toBe(
      'Fresh',
    )
    expect(stale(activeClient)).toBe(false)
  })

  it('rejects and marks the query stale when an unwatched descriptor refresh fails', async () => {
    const activeClient = makeClient([failingProbeMock()])

    await expect(refetchAfterWrite(activeClient, DESCRIPTOR)).rejects.toThrow('refetch boom')

    expect(stale(activeClient)).toBe(true)
  })

  it('marks the query stale when the page leaves before its refresh fails', async () => {
    const failure = createAnswerHold('SupersedeProbe', 1)
    const activeClient = makeClient([queryMock(PROBE, 'Initial'), failingProbeMock()], failure.link)
    const { unmount } = renderWatcher(activeClient)
    await waitFor(() => expect(label('probe')).toBe('Initial'))

    const refresh = refetchAfterWrite(activeClient, DESCRIPTOR)
    await waitFor(() => expect(sends.probe).toBe(2))
    await leavePage(unmount)
    failure.release()

    await expect(refresh).rejects.toThrow('refetch boom')
    expect(stale(activeClient)).toBe(true)
  })

  it('clears the mark when a later unwatched refresh of the query is answered', async () => {
    const activeClient = makeClient([failingProbeMock(), queryMock(PROBE, 'Fresh')])
    await expect(refetchAfterWrite(activeClient, DESCRIPTOR)).rejects.toThrow('refetch boom')
    expect(stale(activeClient)).toBe(true)

    await refetchAfterWrite(activeClient, DESCRIPTOR)

    expect(stale(activeClient)).toBe(false)
  })

  it('reads a query declaring a variable default under the variables a useQuery caller passes', async () => {
    const activeClient = makeClient([
      {
        error: new Error('refetch boom'),
        request: { query: DEFAULTED, variables: { id: 1 } },
      },
    ])

    await expect(refetchAfterWrite(activeClient, [{ query: DEFAULTED }])).rejects.toThrow(
      'refetch boom',
    )

    expect(isCacheStale(activeClient, DEFAULTED)).toBe(true)
    expect(isCacheStale(activeClient, DEFAULTED, { id: 1 })).toBe(true)
    expect(isCacheStale(activeClient, DEFAULTED, { id: 2 })).toBe(false)
  })

  it('marks the query stale even when releasing the hold on a page that left throws', async () => {
    const failure = createAnswerHold('SupersedeProbe', 1)
    const activeClient = makeClient([queryMock(PROBE, 'Initial'), failingProbeMock()], failure.link)
    const { unmount } = renderWatcher(activeClient)
    await waitFor(() => expect(label('probe')).toBe('Initial'))
    const watcher = watcherOf(activeClient)
    const subscribe = watcher.subscribe.bind(watcher)
    vi.spyOn(watcher, 'subscribe').mockImplementation((observer) => {
      const subscription = subscribe(observer)
      const unsubscribe = subscription.unsubscribe.bind(subscription)
      subscription.unsubscribe = () => {
        unsubscribe()
        throw new Error('teardown boom')
      }
      return subscription
    })

    const refresh = refetchAfterWrite(activeClient, DESCRIPTOR)
    await waitFor(() => expect(sent('probe')).toBe(2))
    await leavePage(unmount)
    failure.release()

    await expect(refresh).rejects.toThrow('refetch boom')
    await waitFor(() => expect(stale(activeClient)).toBe(true))
  })

  it('marks the query stale when the refresh that superseded an unwatched one fails', async () => {
    const activeClient = makeClient([queryMock(PROBE, 'Stale', HELD_MS), failingProbeMock()])

    const first = refetchAfterWrite(activeClient, DESCRIPTOR)
    await waitFor(() => expect(sends.probe).toBe(1))
    await expect(refetchAfterWrite(activeClient, DESCRIPTOR)).rejects.toThrow('refetch boom')

    expect(await outcome(first)).toBe('resolved')
    expect(stale(activeClient)).toBe(true)
  })

  // The replacement's answer is held back, so an abort that marked the query would still read marked once the first refresh has settled.
  it('supersedes an unwatched descriptor refresh still in flight rather than joining it', async () => {
    const freshAnswer = createAnswerHold('SupersedeProbe', 1)
    const activeClient = makeClient(
      [queryMock(PROBE, 'Stale', HELD_MS), queryMock(PROBE, 'Fresh')],
      freshAnswer.link,
    )

    const first = refetchAfterWrite(activeClient, DESCRIPTOR)
    await waitFor(() => expect(sends.probe).toBe(1))
    const second = refetchAfterWrite(activeClient, DESCRIPTOR)

    expect(await outcome(first)).toBe('resolved')
    await waitFor(() => expect(sends.probe).toBe(2))
    expect(stale(activeClient)).toBe(false)
    freshAnswer.release()
    await second
    expect(activeClient.readQuery({ query: PROBE, variables: { id: ID } })?.probe.label).toBe(
      'Fresh',
    )
  })
})

describe('refetchWatcherAfterWrite', () => {
  const renderProbeQuery = (activeClient: ApolloClient, fetchPolicy?: WatchPolicy) =>
    renderHook(() => useQuery(PROBE, { fetchPolicy, throwError: false, variables: { id: ID } }), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ApolloProvider client={activeClient}>{children}</ApolloProvider>
      ),
    })

  it("resolves with the watcher's own fresh answer", async () => {
    const activeClient = makeClient([queryMock(PROBE, 'Initial'), queryMock(PROBE, 'Fresh')])
    const { result } = renderProbeQuery(activeClient)
    await waitFor(() => expect(result.current.data?.probe.label).toBe('Initial'))

    let answer: string | undefined
    await act(async () => {
      answer = (await refetchWatcherAfterWrite(activeClient, result.current.observable)).data?.probe
        .label
    })

    expect(answer).toBe('Fresh')
    expect(sends.probe).toBe(2)
  })

  it('supersedes every co-mounted watcher of its query and variables once, and none of other variables', async () => {
    const activeClient = makeClient([
      queryMock(PROBE, 'Initial'),
      queryMock(PROBE, 'Initial', 0, OTHER_ID),
      queryMock(PROBE, 'Fresh'),
      queryMock(PROBE, 'Fresh'),
      queryMock(PROBE, 'Duplicate'),
      queryMock(PROBE, 'Refetched', 0, OTHER_ID),
    ])
    render(
      <ApolloProvider client={activeClient}>
        <Watcher query={PROBE} testId="probe" />
        <Watcher fetchPolicy="cache-and-network" query={PROBE} testId="twin" />
        <Watcher id={OTHER_ID} query={PROBE} testId="other" />
      </ApolloProvider>,
    )
    await waitFor(() => expect(label('probe')).toBe('Initial'))
    await waitFor(() => expect(label('twin')).toBe('Initial'))
    await waitFor(() => expect(label('other')).toBe('Initial'))
    const before = sent('probe')
    const watchers = [...activeClient.getObservableQueries([PROBE])].filter(
      (candidate) => candidate.variables.id === ID,
    )
    expect(watchers).toHaveLength(2)
    const [watcher] = watchers
    if (!watcher) throw new Error('expected a mounted SupersedeProbe watcher')

    await act(async () => {
      await refetchWatcherAfterWrite(activeClient, watcher)
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })

    expect(sent('probe')).toBe(before + 2)
    expect(sends.probe2).toBe(1)
    expect(label('probe')).toBe('Fresh')
    expect(label('twin')).toBe('Fresh')
    expect(label('other')).toBe('Initial')
  })

  // The watcher sits between two twins in registration order, so neither the first nor the last request sent is its own.
  it('answers with its own request when co-mounted watchers are superseded before and after it', async () => {
    const activeClient = makeClient([
      queryMock(PROBE, 'Initial'),
      queryMock(PROBE, 'To the first watcher'),
      queryMock(PROBE, 'To this watcher'),
      queryMock(PROBE, 'To the last watcher'),
    ])
    render(
      <ApolloProvider client={activeClient}>
        <Watcher query={PROBE} testId="probe" />
        <Watcher fetchPolicy="cache-and-network" query={PROBE} testId="twin" />
        <Watcher fetchPolicy="cache-and-network" query={PROBE} testId="last" />
      </ApolloProvider>,
    )
    await waitFor(() => expect(label('last')).toBe('Initial'))
    expect(label('twin')).toBe('Initial')
    expect(sent('probe')).toBe(1)
    const [first, target, last] = [...activeClient.getObservableQueries('active')]
    if (!first || !target || !last)
      throw new Error('expected three mounted SupersedeProbe watchers')

    let answer: string | undefined
    await act(async () => {
      answer = (await refetchWatcherAfterWrite(activeClient, target)).data?.probe.label
    })

    expect(answer).toBe('To this watcher')
    expect(sent('probe')).toBe(4)
  })

  it("resolves with a later supersession's answer when one replaces its request", async () => {
    const activeClient = makeClient([
      queryMock(PROBE, 'Initial'),
      queryMock(PROBE, 'Stale', HELD_MS),
      queryMock(PROBE, 'Fresh'),
    ])
    const { result } = renderProbeQuery(activeClient)
    await waitFor(() => expect(result.current.data?.probe.label).toBe('Initial'))

    const first = refetchWatcherAfterWrite(activeClient, result.current.observable)
    await waitFor(() => expect(sends.probe).toBe(2))
    await act(async () => {
      await refetchAfterWrite(activeClient, [PROBE])
    })

    expect((await first).data?.probe.label).toBe('Fresh')
    expect(sends.probe).toBe(3)
  })

  it('follows two consecutive supersessions to the last request', async () => {
    const activeClient = makeClient([
      queryMock(PROBE, 'Initial'),
      queryMock(PROBE, 'Stale', HELD_MS),
      queryMock(PROBE, 'Superseded too', HELD_MS),
      queryMock(PROBE, 'Fresh'),
    ])
    const { result } = renderProbeQuery(activeClient)
    await waitFor(() => expect(result.current.data?.probe.label).toBe('Initial'))

    const first = refetchWatcherAfterWrite(activeClient, result.current.observable)
    await waitFor(() => expect(sends.probe).toBe(2))
    const middle = refetchAfterWrite(activeClient, [PROBE])
    await waitFor(() => expect(sends.probe).toBe(3))
    await act(async () => {
      await refetchAfterWrite(activeClient, [PROBE])
    })

    expect((await first).data?.probe.label).toBe('Fresh')
    expect(await outcome(middle)).toBe('resolved')
    expect(sends.probe).toBe(4)
  })

  it('rejects with the AbortError when no supersession replaced its aborted request', async () => {
    const activeClient = makeClient([
      queryMock(PROBE, 'Initial'),
      queryMock(PROBE, 'Stale', HELD_MS),
      queryMock(PROBE, 'Fresh'),
    ])
    const { result } = renderProbeQuery(activeClient)
    await waitFor(() => expect(result.current.data?.probe.label).toBe('Initial'))
    const { observable } = result.current

    const rejection = expect(refetchWatcherAfterWrite(activeClient, observable)).rejects
    const aborted = rejection.toMatchObject({ name: 'AbortError' })
    await waitFor(() => expect(sends.probe).toBe(2))
    await act(async () => {
      await observable.reobserve({
        context: { queryDeduplication: false },
        fetchPolicy: 'cache-and-network',
      })
    })

    await aborted
  })

  it('rejects a genuine failure and still lands it on the watching useQuery', async () => {
    const activeClient = makeClient([queryMock(PROBE, 'Initial'), failingProbeMock()])
    const { result } = renderProbeQuery(activeClient)
    await waitFor(() => expect(result.current.data?.probe.label).toBe('Initial'))

    await act(async () => {
      await expect(
        refetchWatcherAfterWrite(activeClient, result.current.observable),
      ).rejects.toThrow('refetch boom')
    })

    await waitFor(() => expect(result.current.error?.message).toBe('refetch boom'))
  })

  // An identical request is held in flight, so a refresh that joined it rather than sending its own would answer 'Stale'.
  it.each<'cache-only' | 'standby'>(['cache-only', 'standby'])(
    "refreshes a %s watcher through its throwaway, never by reobserving it, and resolves with the throwaway's answer",
    async (fetchPolicy) => {
      const activeClient = makeClient([
        queryMock(PROBE, 'Stale', HELD_MS),
        queryMock(PROBE, 'Fresh'),
        queryMock(PROBE, 'Duplicate'),
      ])
      activeClient.writeQuery({
        data: { probe: probe('Initial') },
        query: PROBE,
        variables: { id: ID },
      })
      const { result } = renderProbeQuery(activeClient, fetchPolicy)
      const { observable } = result.current
      const reobserve = vi.spyOn(observable, 'reobserve')
      const refetch = vi.spyOn(observable, 'refetch')
      activeClient
        .query({ fetchPolicy: 'network-only', query: PROBE, variables: { id: ID } })
        .catch(() => undefined)
      await waitFor(() => expect(sends.probe).toBe(1))

      const reread = refetchWatcherAfterWrite(activeClient, observable)
      expect(refetch).not.toHaveBeenCalled()
      expect(reobserve).not.toHaveBeenCalled()
      await waitFor(() => expect(sends.probe).toBe(2))
      let answer: string | undefined
      await act(async () => {
        answer = (await reread).data?.probe.label
      })

      expect(answer).toBe('Fresh')
      expect(sent('probe')).toBe(2)
      expect(observable.options.fetchPolicy).toBe(fetchPolicy)
      expect(activeClient.readQuery({ query: PROBE, variables: { id: ID } })?.probe.label).toBe(
        'Fresh',
      )
    },
  )

  // A stale closure resolving after the page unmounted: the watcher is gone and no twin is mounted, so the throwaway fetches.
  it('keeps a torn-down no-cache watcher’s throwaway out of the shared cache', async () => {
    const activeClient = makeClient([queryMock(PROBE, 'Initial'), queryMock(PROBE, 'Fresh')])
    const { result, unmount } = renderProbeQuery(activeClient, 'no-cache')
    await waitFor(() => expect(result.current.data?.probe.label).toBe('Initial'))
    const { observable } = result.current
    unmount()
    await waitFor(() => expect(activeClient.getObservableQueries('active').size).toBe(0))

    const answer = await refetchWatcherAfterWrite(activeClient, observable)

    expect(answer.data?.probe.label).toBe('Fresh')
    expect(sent('probe')).toBe(2)
    expect(activeClient.readQuery({ query: PROBE, variables: { id: ID } })).toBeNull()
  })

  it('leaves a mark in place when a no-cache re-read is answered, since it never wrote the cache', async () => {
    const activeClient = makeClient([
      queryMock(PROBE, 'Initial'),
      failingProbeMock(),
      queryMock(PROBE, 'Fresh'),
    ])
    const { result, unmount } = renderProbeQuery(activeClient, 'no-cache')
    await waitFor(() => expect(result.current.data?.probe.label).toBe('Initial'))
    const { observable } = result.current
    unmount()
    await waitFor(() => expect(activeClient.getObservableQueries('active').size).toBe(0))
    await expect(refetchAfterWrite(activeClient, DESCRIPTOR)).rejects.toThrow('refetch boom')
    expect(stale(activeClient)).toBe(true)

    await refetchWatcherAfterWrite(activeClient, observable)

    expect(sent('probe')).toBe(3)
    expect(stale(activeClient)).toBe(true)
  })

  it('leaves a mark in place when the answer carries an error', async () => {
    const activeClient = makeClient([
      queryMock(PROBE, 'Initial'),
      {
        maxUsageCount: 1,
        request: { query: PROBE, variables: { id: ID } },
        result: { data: { probe: probe('Partial') }, errors: [{ message: 'partial' }] },
      } satisfies MockLink.MockedResponse<ProbeQuery>,
    ])
    const observable = activeClient.watchQuery({
      errorPolicy: 'all',
      query: PROBE,
      variables: { id: ID },
    })
    const subscription = observable.subscribe({})
    await waitFor(() => expect(observable.getCurrentResult().data?.probe?.label).toBe('Initial'))
    markStaleCache(activeClient, PROBE, { id: ID })

    const answer = await refetchWatcherAfterWrite(activeClient, observable)

    expect(answer.error).toBeDefined()
    expect(stale(activeClient)).toBe(true)
    subscription.unsubscribe()
  })
})

const BARE: TypedDocumentNode<{ bare: Probe }, Record<string, never>> = gql`
  query SupersedeBare {
    bare {
      id
      label
    }
  }
`

describe('watchersOf', () => {
  // Seeded so a cache-first watcher answers from the cache and sends nothing.
  const watch = (activeClient: ApolloClient, options: ApolloClient.WatchQueryOptions<any, any>) => {
    const observable = activeClient.watchQuery(options)
    return observable.subscribe({ error: () => undefined, next: () => undefined })
  }

  it('matches a watcher with no variables against an empty set', () => {
    const activeClient = makeClient([])
    activeClient.writeQuery({ data: { bare: probe('Bare') }, query: BARE })
    const subscription = watch(activeClient, { query: BARE })

    expect(watchersOf(activeClient, 'SupersedeBare', {})).toHaveLength(1)
    expect(watchersOf(activeClient, 'SupersedeBare', { id: ID })).toHaveLength(0)
    subscription.unsubscribe()
  })

  it('matches a watcher with variables on exactly those variables', () => {
    const activeClient = makeClient([])
    seedProbe(activeClient)
    const subscription = watch(activeClient, { query: PROBE, variables: { id: ID } })

    expect(watchersOf(activeClient, 'SupersedeProbe', { id: ID })).toHaveLength(1)
    expect(watchersOf(activeClient, 'SupersedeProbe', { id: OTHER_ID })).toHaveLength(0)
    expect(watchersOf(activeClient, 'SupersedeProbe', {})).toHaveLength(0)
    expect(watchersOf(activeClient, 'SupersedeBystander', { id: ID })).toHaveLength(0)
    subscription.unsubscribe()
  })

  it('matches variables as Apollo does, where a key set to undefined is absent', () => {
    const activeClient = makeClient([])
    seedProbe(activeClient)
    const subscription = watch(activeClient, { query: PROBE, variables: { id: ID } })

    expect(watchersOf(activeClient, 'SupersedeProbe', { id: ID, scopes: undefined })).toHaveLength(
      1,
    )
    subscription.unsubscribe()
  })

  it('leaves out a watcher a re-read never reobserves', () => {
    const activeClient = makeClient([])
    seedProbe(activeClient)
    const subscription = watch(activeClient, {
      fetchPolicy: 'cache-only',
      query: PROBE,
      variables: { id: ID },
    })

    expect(watchersOf(activeClient, 'SupersedeProbe', { id: ID })).toHaveLength(0)
    subscription.unsubscribe()
  })
})

// A cache-first page that mounts while a post-write re-read is out finds the pre-write answer in the cache and sends nothing, so it never sees the re-read
// fail. `dispatch` reads such a page once. Every arm seeds the cache so a mounting cache-first page sends nothing itself, and parks the failing response
// until the arm has finished mounting, so no step races a timer.
describe('the late-mount re-read', () => {
  // Counts probe requests on arrival at the link, and parks the next arrivals in the gates `park` names, in order, until `release` opens a gate. The mocks
  // are consumed in the order requests reach the MockLink, so a parked request takes its mock when released.
  const makeHeldClient = (mocks: MockLink.MockedResponse[], gates = 1) => {
    const queue: number[] = []
    // A released request passes the gates after its own, which must not take it again.
    const claimed = new WeakSet<ApolloLink.Operation>()
    const holds = Array.from({ length: gates }, (_, gate) =>
      createResponseHold('SupersedeProbe', (operation) => {
        if (claimed.has(operation) || queue[0] !== gate) return false
        claimed.add(operation)
        queue.shift()
        return true
      }),
    )
    const tracker = createReadTracker('SupersedeProbe')
    return {
      activeClient: makeClient(mocks, tracker.link, ...holds.map((hold) => hold.link)),
      arrived: tracker.sinceMark,
      park: (...parkedGates: number[]) => {
        queue.splice(0, queue.length, ...parkedGates)
      },
      release: (gate = 0) => holds[gate]?.release(),
    }
  }

  const settleQuietly = () =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100))
    })

  const renderErrorWatcher = (activeClient: ApolloClient) =>
    renderHook(() => useQuery(PROBE, { throwError: false, variables: { id: ID } }), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ApolloProvider client={activeClient}>{children}</ApolloProvider>
      ),
    })

  const mountedWatchers = (activeClient: ApolloClient) =>
    [...activeClient.getObservableQueries('active')].filter((watcher) => watcher.hasObservers())

  // A refresh of a seeded query that no page watches, its failing response parked in the first gate, with one answer ready for a late read.
  const refreshWithNoPage = async (extraMocks: MockLink.MockedResponse[] = []) => {
    const held = makeHeldClient([
      ...extraMocks,
      failingProbeMock(),
      queryMock(PROBE, 'Server'),
      queryMock(PROBE, 'Never'),
    ])
    seedProbe(held.activeClient)
    held.park(0)
    const refresh = refetchAfterWrite(held.activeClient, DESCRIPTOR)
    await waitFor(() => expect(held.arrived()).toBe(1))
    held.park()
    return { ...held, refresh }
  }

  it('reads a page that mounted while an unwatched refetchAfterWrite was out, once the refresh fails', async () => {
    const { activeClient, arrived, refresh, release } = await refreshWithNoPage()

    renderWatcher(activeClient)
    await waitFor(() => expect(label('probe')).toBe('Pre'))
    expect(arrived()).toBe(1)
    release()
    expect(await outcome(refresh)).toBe('Error')

    await waitFor(() => expect(label('probe')).toBe('Server'))
    await waitFor(() => expect(stale(activeClient)).toBe(false))
    await settleQuietly()
    expect(arrived()).toBe(2)
  })

  it('reads a fresh page once when the watched page it superseded left mid-flight', async () => {
    const { activeClient, arrived, park, release } = makeHeldClient([
      queryMock(PROBE, 'Initial'),
      failingProbeMock(),
      queryMock(PROBE, 'Server'),
      queryMock(PROBE, 'Never'),
    ])
    const first = renderWatcher(activeClient)
    await waitFor(() => expect(label('probe')).toBe('Initial'))
    park(0)
    const refresh = refetchAfterWrite(activeClient, DESCRIPTOR)
    await waitFor(() => expect(arrived()).toBe(2))
    park()

    first.unmount()
    renderWatcher(activeClient)
    await waitFor(() => expect(label('probe')).toBe('Initial'))
    release()
    expect(await outcome(refresh)).toBe('Error')

    await waitFor(() => expect(label('probe')).toBe('Server'))
    await waitFor(() => expect(stale(activeClient)).toBe(false))
    await settleQuietly()
    expect(arrived()).toBe(3)
  })

  it('does not read again a page that was mounted when the refresh was dispatched, which reports the failure itself', async () => {
    const activeClient = makeClient([
      queryMock(PROBE, 'Initial'),
      failingProbeMock(),
      queryMock(PROBE, 'Never'),
    ])
    const { result } = renderErrorWatcher(activeClient)
    await waitFor(() => expect(result.current.data?.probe.label).toBe('Initial'))

    await expect(refetchAfterWrite(activeClient, DESCRIPTOR)).rejects.toThrow('refetch boom')

    await waitFor(() => expect(result.current.error?.message).toBe('refetch boom'))
    await settleQuietly()
    expect(sent('probe')).toBe(2)
    expect(stale(activeClient)).toBe(false)
  })

  it('reads a late page once and leaves a page that was watching to report the failure', async () => {
    const { activeClient, arrived, park, release } = makeHeldClient([
      queryMock(PROBE, 'Initial'),
      failingProbeMock(),
      queryMock(PROBE, 'Server'),
      queryMock(PROBE, 'Never'),
    ])
    const watching = renderErrorWatcher(activeClient)
    await waitFor(() => expect(watching.result.current.data?.probe.label).toBe('Initial'))
    park(0)
    const refresh = refetchAfterWrite(activeClient, DESCRIPTOR)
    await waitFor(() => expect(arrived()).toBe(2))
    park()

    renderWatcher(activeClient)
    await waitFor(() => expect(label('probe')).toBe('Initial'))
    release()
    expect(await outcome(refresh)).toBe('Error')

    await waitFor(() => expect(watching.result.current.error?.message).toBe('refetch boom'))
    await waitFor(() => expect(label('probe')).toBe('Server'))
    await settleQuietly()
    expect(arrived()).toBe(3)
    expect(stale(activeClient)).toBe(false)
  })

  describe('at most once', () => {
    // A page already watching keeps the first failure unmarked, so a page mounting while the late read is out sends nothing of its own.
    const lateReadFailsWhileAnotherPageMounts = async (lateLeaves: boolean) => {
      const { activeClient, arrived, park, release } = makeHeldClient(
        [
          queryMock(PROBE, 'Initial'),
          failingProbeMock(),
          failingProbeMock(),
          queryMock(PROBE, 'Never'),
        ],
        2,
      )
      renderErrorWatcher(activeClient)
      await waitFor(() => expect(arrived()).toBe(1))
      park(0)
      const refresh = refetchAfterWrite(activeClient, DESCRIPTOR)
      await waitFor(() => expect(arrived()).toBe(2))
      const late = renderWatcher(activeClient)
      await waitFor(() => expect(label('probe')).toBe('Initial'))
      park(1)
      release(0)
      expect(await outcome(refresh)).toBe('Error')
      await waitFor(() => expect(arrived()).toBe(3))

      // Mounted while the late read is out: this page is itself late for it, and a late read never starts another.
      render(
        <ApolloProvider client={activeClient}>
          <Watcher query={PROBE} testId="later" />
        </ApolloProvider>,
      )
      await waitFor(() => expect(label('later')).toBe('Initial'))
      if (lateLeaves) await leavePage(late.unmount)
      release(1)

      if (lateLeaves) await waitFor(() => expect(stale(activeClient)).toBe(true))
      await settleQuietly()
      expect(arrived()).toBe(3)
      expect(label('later')).toBe('Initial')
      expect(stale(activeClient)).toBe(lateLeaves)
    }

    it('stops when the late read fails with its page still mounted', async () => {
      await lateReadFailsWhileAnotherPageMounts(false)
    })

    it('stops when the late read fails after its page has left', async () => {
      await lateReadFailsWhileAnotherPageMounts(true)
    })
  })

  it('reads a late page once when two superseded watchers of one write both fail', async () => {
    const { activeClient, arrived, park, release } = makeHeldClient([
      queryMock(PROBE, 'Initial'),
      failingProbeMock(),
      failingProbeMock(),
      queryMock(PROBE, 'Server'),
      queryMock(PROBE, 'Never'),
    ])
    const pages = render(
      <ApolloProvider client={activeClient}>
        <Watcher query={PROBE} testId="probe" />
        <Watcher fetchPolicy="cache-and-network" query={PROBE} testId="twin" />
      </ApolloProvider>,
    )
    await waitFor(() => expect(label('twin')).toBe('Initial'))
    park(0, 0)
    const refresh = refetchAfterWrite(activeClient, DESCRIPTOR)
    await waitFor(() => expect(arrived()).toBe(3))
    park()

    pages.unmount()
    renderWatcher(activeClient)
    await waitFor(() => expect(label('probe')).toBe('Initial'))
    release()
    expect(await outcome(refresh)).toBe('Error')

    await waitFor(() => expect(label('probe')).toBe('Server'))
    await settleQuietly()
    expect(arrived()).toBe(4)
    expect(stale(activeClient)).toBe(false)
  })

  // The watcher dispatched last fails first: its sibling is still out, watched, cache-first and dispatched before it, so only the watchers captured at the
  // start keep the sibling from being superseded again.
  it('leaves a sibling superseded by the same write alone when the other fails first', async () => {
    const { activeClient, arrived, park, release } = makeHeldClient(
      [queryMock(PROBE, 'Initial'), failingProbeMock(), queryMock(PROBE, 'Never')],
      2,
    )
    render(
      <ApolloProvider client={activeClient}>
        <Watcher query={PROBE} testId="probe" />
        <Watcher query={PROBE} testId="twin" />
      </ApolloProvider>,
    )
    await waitFor(() => expect(label('twin')).toBe('Initial'))
    park(0, 1)
    const refresh = refetchAfterWrite(activeClient, DESCRIPTOR)
    await waitFor(() => expect(arrived()).toBe(3))
    release(1)

    expect(await outcome(refresh)).toBe('Error')
    await settleQuietly()

    expect(arrived()).toBe(3)
    expect(stale(activeClient)).toBe(false)
  })

  describe('a late read that cannot start', () => {
    // A page already watching keeps the failure unmarked; the late page's reobserve then throws.
    const lateReadCannotStart = async () => {
      const { activeClient, arrived, park, release } = makeHeldClient([
        queryMock(PROBE, 'Initial'),
        failingProbeMock(),
        queryMock(PROBE, 'Never'),
      ])
      renderErrorWatcher(activeClient)
      await waitFor(() => expect(arrived()).toBe(1))
      park(0)
      const refresh = refetchAfterWrite(activeClient, DESCRIPTOR)
      await waitFor(() => expect(arrived()).toBe(2))
      park()
      const lateRender = renderWatcher(activeClient)
      await waitFor(() => expect(label('probe')).toBe('Initial'))
      const late = mountedWatchers(activeClient).at(-1)
      if (!late) throw new Error('expected a mounted late watcher')
      vi.spyOn(late, 'reobserve').mockImplementation(() => {
        throw new Error('cannot start')
      })
      release()
      expect(await outcome(refresh)).toBe('Error')
      return { activeClient, arrived, late, lateRender }
    }

    it('marks the query stale, though a watching page kept the failure unmarked', async () => {
      const { activeClient, arrived } = await lateReadCannotStart()

      await waitFor(() => expect(stale(activeClient)).toBe(true))
      expect(arrived()).toBe(2)
    })

    it('leaves the late page with no observer once it unmounts', async () => {
      const { activeClient, late, lateRender } = await lateReadCannotStart()
      await waitFor(() => expect(stale(activeClient)).toBe(true))

      lateRender.unmount()

      await waitFor(() => expect(late.hasObservers()).toBe(false))
    })
  })

  it('reads the remaining late pages when the start of one read throws', async () => {
    const { activeClient, arrived, refresh, release } = await refreshWithNoPage()
    render(
      <ApolloProvider client={activeClient}>
        <Watcher query={PROBE} testId="unstartable" />
        <Watcher query={PROBE} testId="startable" />
      </ApolloProvider>,
    )
    await waitFor(() => expect(label('unstartable')).toBe('Pre'))
    const [unstartable] = mountedWatchers(activeClient)
    if (!unstartable) throw new Error('expected a mounted late watcher')
    const reobserve = vi.spyOn(unstartable, 'reobserve').mockImplementation(() => {
      throw new Error('cannot start')
    })
    release()
    expect(await outcome(refresh)).toBe('Error')

    await waitFor(() => expect(label('startable')).toBe('Server'))
    await settleQuietly()
    expect(reobserve).toHaveBeenCalledTimes(1)
    expect(arrived()).toBe(2)
  })

  describe('a page whose policy reads the network on mount', () => {
    // It fetched for itself, so a read of it when the refresh fails would only put a failure in front of an answer it already shows.
    it.each(['cache-and-network', 'network-only', 'no-cache'] as const)(
      'is left alone under %s',
      async (fetchPolicy) => {
        const { activeClient, arrived, refresh, release } = await refreshWithNoPage([
          queryMock(PROBE, 'Fresh'),
        ])

        render(
          <ApolloProvider client={activeClient}>
            <Watcher fetchPolicy={fetchPolicy} query={PROBE} testId="probe" />
          </ApolloProvider>,
        )
        await waitFor(() => expect(label('probe')).toBe('Fresh'))
        expect(arrived()).toBe(2)
        release()
        expect(await outcome(refresh)).toBe('Error')

        await settleQuietly()
        expect(arrived()).toBe(2)
        expect(label('probe')).toBe('Fresh')
      },
    )

    it('is left alone when it read past a stale mark', async () => {
      const { activeClient, arrived, refresh, release } = await refreshWithNoPage([
        queryMock(PROBE, 'Fresh'),
      ])
      markStaleCache(activeClient, PROBE, { id: ID })

      renderWatcher(activeClient)
      await waitFor(() => expect(label('probe')).toBe('Fresh'))
      expect(arrived()).toBe(2)
      release()
      expect(await outcome(refresh)).toBe('Error')

      await settleQuietly()
      expect(arrived()).toBe(2)
      expect(label('probe')).toBe('Fresh')
    })
  })

  // Apollo rejects every request in flight on a store reset, and what a read would find in the cache it emptied is nothing.
  it('starts no late read when a store reset rejects the refresh', async () => {
    const { activeClient, arrived, refresh } = await refreshWithNoPage()
    renderWatcher(activeClient)
    await waitFor(() => expect(label('probe')).toBe('Pre'))

    await act(async () => {
      await trackStoreReset(() => activeClient.clearStore())
    })
    await expect(refresh).rejects.toThrow(/Store reset/)

    await settleQuietly()
    expect(arrived()).toBe(1)
  })

  // A registered watcher with no observer is no page, whatever its policy: a plain `watchQuery` that was reobserved and never subscribed to.
  it('leaves a registered watcher with no observer alone', async () => {
    const held = makeHeldClient(
      [failingProbeMock(), queryMock(PROBE, 'Server'), queryMock(PROBE, 'Never')],
      2,
    )
    const { activeClient, arrived, park, release } = held
    park(0)
    const refresh = refetchAfterWrite(activeClient, DESCRIPTOR)
    await waitFor(() => expect(arrived()).toBe(1))
    park(1)
    const unobserved = activeClient.watchQuery({ query: PROBE, variables: { id: ID } })
    unobserved.reobserve().catch(() => undefined)
    await waitFor(() => expect(arrived()).toBe(2))
    release(0)
    expect(await outcome(refresh)).toBe('Error')

    await settleQuietly()
    expect(arrived()).toBe(2)
    expect(unobserved.hasObservers()).toBe(false)
  })
})
