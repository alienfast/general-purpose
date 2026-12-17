// @vitest-environment jsdom

/**
 * Measures the claim storeResetWindow.ts makes about timing: that the window trackStoreReset holds open outlives the
 * render carrying a store reset's abort, so useQuery classifies that abort as transient without reading its text.
 * A real ApolloClient over a MockLink whose first response never arrives, with the wording patterns mocked away so the window is the only
 * thing that can keep the abort off the error boundary; the control runs the identical reset bare and must reach it.
 */

import { trackStoreReset } from '@alienfast/common/apollo/storeResetWindow'
import { ApolloClient, ApolloLink, gql, InMemoryCache, Observable } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { MockLink } from '@apollo/client/testing'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { Component, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockParkedRead } from '../test/mockParkedRead.ts'
import { resetMutationErrorDedupe } from './sentryErrorDedupe.ts'

vi.mock('@alienfast/common/apollo/apolloNavigationErrors', async () => {
  const { isStoreResetting } = await import('@alienfast/common/apollo/storeResetWindow')
  // Only the window: any wording-based match and the shape gate are both deliberately absent so neither can mask the property under test.
  return {
    isApolloNavigationError: () => isStoreResetting(),
    isRecoveringNavigationError: () => isStoreResetting(),
  }
})

vi.mock('@sentry/nextjs', () => import('../test/mockSentryCapture.ts'))

vi.mock('@alienfast/logger', () => import('../test/mockLogger.ts'))

vi.mock('./usePolling.tsx', () => import('../test/mockUsePolling.ts'))

import * as Sentry from '@sentry/nextjs'
import { useQuery } from './useQuery.tsx'

const PROBE = gql`
  query Probe {
    probe
  }
`

const probeMock = () => ({
  delay: 40,
  request: { query: PROBE },
  result: { data: { probe: 'ok' } },
})

function Probe() {
  const { data, loading } = useQuery(PROBE)
  return <span data-testid="state">{loading ? 'loading' : data ? 'data' : 'none'}</span>
}

class Boundary extends Component<{ children: ReactNode }, { caught: Error | null }> {
  state = { caught: null as Error | null }
  static getDerivedStateFromError(caught: Error) {
    return { caught }
  }
  render() {
    return this.state.caught ? <span data-testid="state">caught</span> : this.props.children
  }
}

// The first request is parked rather than delayed: a finite delay is a wall-clock race a main-thread stall can win, leaving the reset nothing to
// abort. Only it is watched: the refetch resetStore issues is torn down unanswered by the bare arm's boundary unmounting Probe, so it proves
// nothing about the reset. `parkedAborted` means torn down while still pending, never merely "did not emit next".
const makeClient = () => {
  const tally = { parkedAborted: false, requests: 0 }
  const watchParked = new ApolloLink((operation, forward) => {
    const isParked = tally.requests++ === 0
    return new Observable((observer) => {
      let settled = false
      const subscription = forward(operation).subscribe({
        complete: () => {
          settled = true
          observer.complete()
        },
        error: (error) => {
          settled = true
          observer.error(error)
        },
        next: (result) => {
          settled = true
          observer.next(result)
        },
      })
      return () => {
        if (isParked && !settled) tally.parkedAborted = true
        subscription.unsubscribe()
      }
    })
  })
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    // Single-use: the helper's unbounded use would park the refetch resetStore issues as well.
    link: ApolloLink.from([
      watchParked,
      new MockLink([{ ...mockParkedRead(PROBE), maxUsageCount: 1 }, probeMock()]),
    ]),
    // Dedup off keeps a reset that stops aborting from hanging on the parked request: the refetch would otherwise join it and never settle.
    queryDeduplication: false,
  })
  return { client, tally }
}

const renderInFlight = async (client: ApolloClient) => {
  render(
    <ApolloProvider client={client}>
      <Boundary>
        <Probe />
      </Boundary>
    </ApolloProvider>,
  )
  await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('loading'))
}

beforeEach(() => {
  vi.mocked(Sentry.captureException).mockClear()
  resetMutationErrorDedupe()
  // React reports a boundary catch to console.error; the control below expects one and it would otherwise drown the log.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('a store reset while a query is in flight', () => {
  it('never reaches the error boundary when the reset runs inside trackStoreReset', async () => {
    const { client, tally } = makeClient()
    await renderInFlight(client)
    expect(tally.parkedAborted).toBe(false)

    await act(async () => {
      await trackStoreReset(() => client.resetStore())
    })

    await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('data'))
    expect(tally.parkedAborted).toBe(true)
    expect(Sentry.captureException).not.toHaveBeenCalled()
  })

  // The control: identical reset, no window, no wording match — the abort must reach the boundary, proving both that
  // the abort really renders as a useQuery error and that the window above is what kept it off the page.
  it('reaches the error boundary when the same reset runs bare', async () => {
    const { client, tally } = makeClient()
    await renderInFlight(client)
    expect(tally.parkedAborted).toBe(false)

    await act(async () => {
      await client.resetStore().catch(() => undefined)
    })

    await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('caught'))
    expect(tally.parkedAborted).toBe(true)
    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
  })
})
