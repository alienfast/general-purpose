// @vitest-environment jsdom

/**
 * WHY: Tests for capture-then-render error handling, 401 suppression scoped to an UnauthenticatedHandlerContext handler
 * (that handler answering whether it can act) and a 403 classified as a denial. Verifies that
 * genuine errors are always captured to Sentry regardless of throwError, that navigation-transient errors are never
 * captured, that throwError: false returns the error in result rather than throwing, that a 401 only suppresses
 * capture/throw when a handler in scope answers canHandle() true — otherwise it falls through to the same
 * capture-and-throw path as any other error, in the same render — and that a 403 captures at warning under a denial kind
 * and marks the Error it throws so the boundary can render the denied page instead of the crash page. Also pins that `skipToken` reaches Apollo untouched, and
 * that `keepDataOnError` returns rather than throws a non-denial failure only while earlier data is on screen.
 */

import {
  ApolloClient,
  CombinedGraphQLErrors,
  gql,
  InMemoryCache,
  type ObservableQuery,
  ServerError,
} from '@apollo/client'
import { MockLink } from '@apollo/client/testing'
import { act, cleanup, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// ─── Module mocks (hoisted before imports resolve) ───────────────────────────

vi.mock('@apollo/client/react', async (importOriginal) => ({
  skipToken: (await importOriginal<typeof import('@apollo/client/react')>()).skipToken,
  useApolloClient: vi.fn(),
  useQuery: vi.fn(),
}))

vi.mock('@sentry/nextjs', () => import('../test/mockSentryCapture.ts'))

vi.mock('@alienfast/logger', () => import('../test/mockLogger.ts'))

vi.mock('./usePolling.tsx', () => import('../test/mockUsePolling.ts'))

// The registration's effect on a failed re-read is pinned in supersedeRefetch.test.tsx over a real client; here only the hook's wiring is.
vi.mock('./supersedeRefetch.ts', () => ({ registerKeepDataOnErrorWatcher: vi.fn() }))

// Passes through to the real window; one test opens it as the hook subscribes, between a render and its effects.
vi.mock('@alienfast/common/apollo/storeResetWindow', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@alienfast/common/apollo/storeResetWindow')>()
  return { ...actual, subscribeStoreReset: vi.fn(actual.subscribeStoreReset) }
})

// ─── Import after mocks ───────────────────────────────────────────────────────

import { subscribeStoreReset, trackStoreReset } from '@alienfast/common/apollo/storeResetWindow'
import {
  skipToken,
  useApolloClient as useApolloClientMock,
  useQuery as useApolloQueryMock,
} from '@apollo/client/react'
import * as Sentry from '@sentry/nextjs'
import { isApolloDenied } from './captureApolloError.ts'
import { resetMutationErrorDedupe } from './sentryErrorDedupe.ts'
import { isCacheStale, markStaleCache } from './staleCache.ts'
import { registerKeepDataOnErrorWatcher } from './supersedeRefetch.ts'
import {
  type UnauthenticatedHandler,
  UnauthenticatedHandlerProvider,
} from './UnauthenticatedHandlerContext.tsx'
import { usePolling } from './usePolling.tsx'
import { useQuery } from './useQuery.tsx'

// ─── Test document ────────────────────────────────────────────────────────────

const TEST_DOCUMENT = gql`
  query Named {
    __typename
  }
`

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Creates a minimal error object that mimics what Apollo returns via useQuery's result.error. `ErrorClass` defaults to
 * the generic `Error` — pass `TypeError` to reproduce the constructor Safari/Chrome/Firefox actually throw for a
 * failed fetch, which resolveApolloErrorMessage's String(error) fallback stamps into the resolved message.
 */
function makeApolloError(
  message: string,
  ErrorClass: ErrorConstructor = Error,
): Error & { graphQLErrors: never[]; networkError: null } {
  const err = new ErrorClass(message) as Error & { graphQLErrors: never[]; networkError: null }
  err.graphQLErrors = []
  err.networkError = null
  return err
}

/**
 * A real branded `ServerError` — `ServerError.is()` checks a brand the Apollo constructor applies, so a hand-shaped
 * object would slip past the predicate and leave the 401 branch untested. `bodyText` defaults to the server's
 * denial text — isForbiddenError narrows on that exact message, so a
 * caller exercising the 403-denial branch must supply it; the 401/500 tests don't care and take the default too.
 */
function makeServerError(
  statusCode: number,
  bodyText = '{"errors":[{"message":"You are not authorized to perform this action."}]}',
): ServerError {
  return new ServerError(`Response not successful: Received status code ${statusCode}`, {
    bodyText,
    response: new Response(bodyText, { status: statusCode }),
  })
}

/** The `captureContext` of the first `Sentry.captureException` call a render produced. */
function firstCaptureContext(): { level?: string; tags: Record<string, string> } {
  const [, ctx] = vi.mocked(Sentry.captureException).mock.calls[0]
  return ctx as { level?: string; tags: Record<string, string> }
}

/** A `renderHook` wrapper putting `handler` in scope as the nearest UnauthenticatedHandlerContext provider. */
function makeWrapper(handler: UnauthenticatedHandler) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <UnauthenticatedHandlerProvider value={handler}>{children}</UnauthenticatedHandlerProvider>
    )
  }
}

/** Runs `render` and returns what it threw — the thrown Error is what carries the denial marker. */
function captureThrown(render: () => void): unknown {
  try {
    render()
  } catch (e) {
    return e
  }
  throw new Error('expected the render to throw, but it returned')
}

// ─── Setup/teardown ───────────────────────────────────────────────────────────

let client: ApolloClient

beforeEach(() => {
  vi.mocked(Sentry.captureException).mockClear()
  resetMutationErrorDedupe()
  client = new ApolloClient({ cache: new InMemoryCache(), link: new MockLink([]) })
  vi.mocked(useApolloClientMock).mockReturnValue(client)
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('useQuery error handling', () => {
  it('throwError: false + genuine error — captures to Sentry, does NOT throw, returns error in result', () => {
    const apolloError = makeApolloError('Something went wrong')
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: apolloError,
      loading: false,
    } as any)

    let result: ReturnType<typeof useQuery> | undefined
    expect(() => {
      const { result: hookResult } = renderHook(() =>
        useQuery(TEST_DOCUMENT, { throwError: false }),
      )
      result = hookResult.current
    }).not.toThrow()

    // Sentry capture must fire for genuine errors even when throwError is false
    expect(Sentry.captureException).toHaveBeenCalledOnce()
    // The error is returned in the result, not thrown
    expect(result?.error).toBe(apolloError)
  })

  // Each row is one way a query aborted by navigation reaches the hook. The WebKit row: resolveApolloErrorMessage falls back to String(error), so the resolved
  // message is 'TypeError: Load failed'; without it in the pattern list Safari/iOS users would get the error page where Chrome users get nothing. The
  // abort row is classified by its AbortError name, so a message no pattern lists must not decide it (Firefox would otherwise render the error page for
  // a query aborted by navigation).
  it.each([
    {
      error: () => makeApolloError('Failed to fetch'),
      name: 'throwError: false + navigation error',
      options: { throwError: false },
    },
    {
      error: () => makeApolloError('Load failed', TypeError),
      name: 'throwError: false + WebKit navigation error',
      options: { throwError: false },
    },
    {
      error: () => new DOMException('xyzzy unlisted wording', 'AbortError'),
      name: 'default throwError + DOMException abort',
      options: {},
    },
  ])('$name — does NOT capture to Sentry, does NOT throw', ({ error, options }) => {
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: error(),
      loading: false,
    } as any)

    expect(() => {
      renderHook(() => useQuery(TEST_DOCUMENT, options))
    }).not.toThrow()

    // Navigation transients must never reach Sentry
    expect(Sentry.captureException).not.toHaveBeenCalled()
  })

  // The shapes real browsers produce: each engine's TypeError wording with the host Sentry's fetch instrumentation appends.
  // Standalone rows rather than a loop over the pattern list, which would agree with the classifier by construction.
  describe.each([
    { engine: 'Chromium', message: 'Failed to fetch (api.example.com)' },
    {
      engine: 'Gecko',
      message: 'NetworkError when attempting to fetch resource. (api.example.com)',
    },
    { engine: 'WebKit', message: 'Load failed (api.example.com)' },
  ])('$engine fetch failure', ({ message }) => {
    beforeEach(() => {
      vi.mocked(useApolloQueryMock).mockReturnValue({
        data: undefined,
        error: makeApolloError(message, TypeError),
        loading: false,
      } as any)
    })

    it('throwError: false — does NOT capture to Sentry, does NOT throw', () => {
      expect(() => {
        renderHook(() => useQuery(TEST_DOCUMENT, { throwError: false }))
      }).not.toThrow()

      expect(Sentry.captureException).not.toHaveBeenCalled()
    })

    it('default throwError — does NOT capture to Sentry, does NOT throw to the error boundary', () => {
      expect(() => {
        renderHook(() => useQuery(TEST_DOCUMENT))
      }).not.toThrow()

      expect(Sentry.captureException).not.toHaveBeenCalled()
    })
  })

  // A CombinedGraphQLErrors is a completed server response, never a platform fetch failure — even when its
  // joined server message happens to CONTAIN a navigation-transient pattern ('Load failed'), isApolloNavigationError
  // excludes it by shape before reading any text, so the genuine error is captured and thrown rather than swallowed.
  it('default throwError + CombinedGraphQLErrors whose message contains "Load failed" — captures to Sentry AND throws', () => {
    const combinedErrors = new CombinedGraphQLErrors({
      data: null,
      errors: [{ message: 'Load failed while generating the report' }],
    })
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: combinedErrors,
      loading: false,
    } as any)

    expect(() => {
      renderHook(() => useQuery(TEST_DOCUMENT))
    }).toThrow()

    expect(Sentry.captureException).toHaveBeenCalledOnce()
  })

  it('default throwError + genuine error — captures to Sentry AND throws', () => {
    const apolloError = makeApolloError('Server error')
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: apolloError,
      loading: false,
    } as any)

    expect(() => {
      renderHook(() => useQuery(TEST_DOCUMENT))
    }).toThrow()

    // Even when throwing, capture must have fired
    expect(Sentry.captureException).toHaveBeenCalledOnce()
  })
})

describe('useQuery 401 vs 403', () => {
  it('401 with a handler that CAN act — does NOT capture to Sentry, does NOT throw, calls handle()', () => {
    const unauthenticated = makeServerError(401)
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: unauthenticated,
      loading: false,
    } as any)
    const handle = vi.fn()

    let result: ReturnType<typeof useQuery> | undefined
    expect(() => {
      const { result: hookResult } = renderHook(() => useQuery(TEST_DOCUMENT), {
        wrapper: makeWrapper({ canHandle: () => true, handle }),
      })
      result = hookResult.current
    }).not.toThrow()

    // A handler that can act owns recovery immediately — throwing/capturing here would race it onto the error boundary.
    expect(Sentry.captureException).not.toHaveBeenCalled()
    expect(handle).toHaveBeenCalledOnce()
    expect(result?.error).toBe(unauthenticated)
  })

  // The live shape of a handler that declines: a root-level handler with no session to recover, i.e. a
  // genuinely anonymous caller at a raising authorization gate. The outcome must survive the root provider —
  // the error page, not a suppressed 401 nothing will ever recover. A throwing render never commits, so this arm cannot
  // pin that handle() is skipped; the `throwError: false` sibling below is what does.
  it('401 with a handler that CANNOT act — captures to Sentry AND throws in the first render', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: makeServerError(401),
      loading: false,
    } as any)
    const handle = vi.fn()

    expect(() => {
      renderHook(() => useQuery(TEST_DOCUMENT), {
        wrapper: makeWrapper({ canHandle: () => false, handle }),
      })
    }).toThrow()

    expect(Sentry.captureException).toHaveBeenCalledOnce()
    expect(handle).not.toHaveBeenCalled()
  })

  it('throwError: false + 401 + a handler that CANNOT act — captures, does NOT throw, never calls handle()', () => {
    const unauthenticated = makeServerError(401)
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: unauthenticated,
      loading: false,
    } as any)
    const handle = vi.fn()

    let result: ReturnType<typeof useQuery> | undefined
    expect(() => {
      const { result: hookResult } = renderHook(
        () => useQuery(TEST_DOCUMENT, { throwError: false }),
        {
          wrapper: makeWrapper({ canHandle: () => false, handle }),
        },
      )
      result = hookResult.current
    }).not.toThrow()

    expect(Sentry.captureException).toHaveBeenCalledOnce()
    expect(result?.error).toBe(unauthenticated)
    expect(handle).not.toHaveBeenCalled()
  })

  // The effect is keyed on the `error` reference, not on a derived scalar: a re-render carrying the same failed result
  // must not re-fire recovery, while a refetch that 401s again must.
  it('calls handle() once per error reference, and again on a new one', () => {
    const first = makeServerError(401)
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: first,
      loading: false,
    } as any)
    const handle = vi.fn()

    const { rerender } = renderHook(() => useQuery(TEST_DOCUMENT), {
      wrapper: makeWrapper({ canHandle: () => true, handle }),
    })
    rerender()
    expect(handle).toHaveBeenCalledOnce()

    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: makeServerError(401),
      loading: false,
    } as any)
    rerender()
    expect(handle).toHaveBeenCalledTimes(2)
  })

  // The effect must act on the single render verdict (`handled`), not re-evaluate canHandle() itself — a handler
  // whose canHandle() answers differently on a second call (a concurrent revocation racing render against the
  // effect) must not desync the two.
  it('effect handle() is driven by the render verdict, not a second canHandle() call', () => {
    const unauthenticated = makeServerError(401)
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: unauthenticated,
      loading: false,
    } as any)
    const canHandle = vi.fn().mockReturnValueOnce(true).mockReturnValue(false)
    const handle = vi.fn()

    renderHook(() => useQuery(TEST_DOCUMENT), {
      wrapper: makeWrapper({ canHandle, handle }),
    })

    expect(handle).toHaveBeenCalledOnce()
  })

  it('401 with no handler in scope — captures to Sentry AND throws (no route ancestor can act on it)', () => {
    const unauthenticated = makeServerError(401)
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: unauthenticated,
      loading: false,
    } as any)

    expect(() => {
      renderHook(() => useQuery(TEST_DOCUMENT))
    }).toThrow()

    expect(Sentry.captureException).toHaveBeenCalledOnce()
  })

  // A host that provides a root-level handler is never handler-less, and the live decline is the `canHandle() === false` arm above. This pins the
  // wrapper's own contract for consumers rendered outside such a provider (stories, an embed), where the context is genuinely undefined.
  it('throwError: false + 401 + no provider at all — captures to Sentry, does NOT throw', () => {
    const unauthenticated = makeServerError(401)
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: unauthenticated,
      loading: false,
    } as any)

    let result: ReturnType<typeof useQuery> | undefined
    expect(() => {
      const { result: hookResult } = renderHook(() =>
        useQuery(TEST_DOCUMENT, { throwError: false }),
      )
      result = hookResult.current
    }).not.toThrow()

    expect(Sentry.captureException).toHaveBeenCalledOnce()
    expect(result?.error).toBe(unauthenticated)
  })

  it('401 with no handler — captured as query_failure at error level, thrown error NOT marked denied', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: makeServerError(401),
      loading: false,
    } as any)

    const thrown = captureThrown(() => {
      renderHook(() => useQuery(TEST_DOCUMENT))
    })

    // A dead session must never take the denied state — it is a sign-in redirect, or (with no handler) a
    // genuine failure. A status predicate written as `>= 401` would redden here.
    expect(firstCaptureContext().tags.kind).toBe('query_failure')
    expect(firstCaptureContext().level).toBeUndefined()
    expect(isApolloDenied(thrown)).toBe(false)
  })
})

describe('useQuery 403 denial', () => {
  it('403 — captured as query_denied at warning naming the operation, thrown error marked denied', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: makeServerError(403),
      loading: false,
    } as any)

    const thrown = captureThrown(() => {
      renderHook(() => useQuery(TEST_DOCUMENT))
    })

    expect(Sentry.captureException).toHaveBeenCalledOnce()
    // Downgraded but never silenced — a feature that is enabled yet answers 403 is tracked from these, so the kind and the operation
    // name both have to survive.
    expect(firstCaptureContext()).toMatchObject({
      level: 'warning',
      tags: { kind: 'query_denied', query: 'Named' },
    })
    expect(isApolloDenied(thrown)).toBe(true)
  })

  it('throwError: false + 403 — still captured as query_denied at warning, does NOT throw', () => {
    const denied = makeServerError(403)
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: denied,
      loading: false,
    } as any)

    let result: ReturnType<typeof useQuery> | undefined
    expect(() => {
      const { result: hookResult } = renderHook(() =>
        useQuery(TEST_DOCUMENT, { throwError: false }),
      )
      result = hookResult.current
    }).not.toThrow()

    // throwError gates only the THROW. An opt-out page still owes Sentry the denial.
    expect(firstCaptureContext()).toMatchObject({
      level: 'warning',
      tags: { kind: 'query_denied' },
    })
    expect(result?.error).toBe(denied)
  })

  it('a same-status 403 with a different body (CSRF header check) is NOT classified as a denial', () => {
    const csrfBody = '{"errors":[{"message":"Forbidden: missing required header"}]}'
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: makeServerError(403, csrfBody),
      loading: false,
    } as any)

    const thrown = captureThrown(() => {
      renderHook(() => useQuery(TEST_DOCUMENT))
    })

    // A total-outage 403 (a proxy stripping the CSRF header) must still page — treating it as a denial would
    // silently downgrade an outage to a low-severity, unpaged event.
    expect(firstCaptureContext().tags.kind).toBe('query_failure')
    expect(firstCaptureContext().level).toBeUndefined()
    expect(isApolloDenied(thrown)).toBe(false)
  })

  it('500 — still query_failure at error level and still throws', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data: undefined,
      error: makeServerError(500),
      loading: false,
    } as any)

    const thrown = captureThrown(() => {
      renderHook(() => useQuery(TEST_DOCUMENT))
    })

    expect(firstCaptureContext().tags.kind).toBe('query_failure')
    expect(firstCaptureContext().level).toBeUndefined()
    expect(isApolloDenied(thrown)).toBe(false)
  })

  it('authorized — no capture, no throw, data returned', () => {
    const data = { __typename: 'Query' }
    vi.mocked(useApolloQueryMock).mockReturnValue({
      data,
      error: undefined,
      loading: false,
    } as any)

    let result: ReturnType<typeof useQuery> | undefined
    expect(() => {
      const { result: hookResult } = renderHook(() => useQuery(TEST_DOCUMENT))
      result = hookResult.current
    }).not.toThrow()

    expect(Sentry.captureException).not.toHaveBeenCalled()
    expect(result?.data).toBe(data)
  })
})

describe('useQuery keepDataOnError', () => {
  const onScreen = { __typename: 'Query' }
  const unavailable = () => makeServerError(503, 'Service Unavailable')

  function mockResult(data: unknown, error: unknown) {
    vi.mocked(useApolloQueryMock).mockReturnValue({ data, error, loading: false } as any)
  }

  it('data on screen + a genuine failure — captures, does NOT throw, returns the error beside the data', () => {
    const error = unavailable()
    mockResult(onScreen, error)

    let result: ReturnType<typeof useQuery> | undefined
    expect(() => {
      const { result: hookResult } = renderHook(() =>
        useQuery(TEST_DOCUMENT, { keepDataOnError: true }),
      )
      result = hookResult.current
    }).not.toThrow()

    expect(Sentry.captureException).toHaveBeenCalledOnce()
    expect(result?.error).toBe(error)
    expect(result?.data).toBe(onScreen)
  })

  it('no data yet + the same failure — still throws to the error boundary', () => {
    mockResult(undefined, unavailable())

    expect(() => {
      renderHook(() => useQuery(TEST_DOCUMENT, { keepDataOnError: true }))
    }).toThrow()

    expect(Sentry.captureException).toHaveBeenCalledOnce()
  })

  it('data on screen + a 403 denial — still throws, marked denied', () => {
    mockResult(onScreen, makeServerError(403))

    const thrown = captureThrown(() => {
      renderHook(() => useQuery(TEST_DOCUMENT, { keepDataOnError: true }))
    })

    expect(isApolloDenied(thrown)).toBe(true)
  })

  // A 401 no handler can act on is a viewer who is signed out: their data must not stay on screen, on a route without a gate above it.
  it.each([
    { handler: 'no handler in scope', wrapper: undefined },
    {
      handler: 'a handler that cannot act',
      wrapper: makeWrapper({ canHandle: () => false, handle: vi.fn() }),
    },
  ])('data on screen + an unhandled 401 ($handler) — still throws, captured', ({ wrapper }) => {
    mockResult(onScreen, makeServerError(401))

    const thrown = captureThrown(() => {
      renderHook(() => useQuery(TEST_DOCUMENT, { keepDataOnError: true }), { wrapper })
    })

    expect(Sentry.captureException).toHaveBeenCalledOnce()
    expect(isApolloDenied(thrown)).toBe(false)
  })

  it('data on screen + a navigation abort — neither captured nor thrown', () => {
    mockResult(onScreen, makeApolloError('Failed to fetch'))

    expect(() => {
      renderHook(() => useQuery(TEST_DOCUMENT, { keepDataOnError: true }))
    }).not.toThrow()

    expect(Sentry.captureException).not.toHaveBeenCalled()
  })

  describe('capture once per streak', () => {
    const result = (error: unknown, loading = false) => ({ data: onScreen, error, loading }) as any

    // Each step past the first re-arms the 5s Sentry dedupe, so the hook's own streak is the only thing that can suppress a repeat.
    function render(first: unknown) {
      vi.mocked(useApolloQueryMock).mockReturnValue(result(first))
      const { rerender } = renderHook(() => useQuery(TEST_DOCUMENT, { keepDataOnError: true }))
      return (next: unknown, loading = false) => {
        resetMutationErrorDedupe()
        vi.mocked(useApolloQueryMock).mockReturnValue(result(next, loading))
        rerender()
      }
    }

    it('a re-render carrying the same failure — captured once', () => {
      const error = makeApolloError('Server error')
      const step = render(error)

      step(error)

      expect(Sentry.captureException).toHaveBeenCalledOnce()
    })

    // A failed poll tick is a new error reference carrying the same message, with Apollo clearing `error` while the tick is in flight.
    it('a new failure with the same message after an in-flight tick, no success between — not re-captured', () => {
      const step = render(makeApolloError('Server error'))

      step(undefined, true)
      step(makeApolloError('Server error'))

      expect(Sentry.captureException).toHaveBeenCalledOnce()
    })

    it('a failure after a settled success — captured again', () => {
      const step = render(makeApolloError('Server error'))

      step(undefined)
      step(makeApolloError('Server error'))

      expect(Sentry.captureException).toHaveBeenCalledTimes(2)
    })

    it('a different message mid-streak — captured', () => {
      const step = render(makeApolloError('Server error'))

      step(makeApolloError('Gateway timeout'))

      expect(Sentry.captureException).toHaveBeenCalledTimes(2)
    })

    // The render classifies the failure as genuine, then a store reset opens before its effect runs and the capture is suppressed. The streak must not be
    // recorded as reported: the same failure outliving the reset has to be captured when the window closes, not hidden until a success.
    it('a store reset opening between the render and its effect — the same failure is captured once the reset ends', async () => {
      const actual = await vi.importActual<
        typeof import('@alienfast/common/apollo/storeResetWindow')
      >('@alienfast/common/apollo/storeResetWindow')
      let release = () => {}
      let reset: Promise<void> | undefined
      vi.mocked(subscribeStoreReset).mockImplementationOnce((listener) => {
        reset = trackStoreReset(
          () =>
            new Promise<void>((resolve) => {
              release = resolve
            }),
        )
        return actual.subscribeStoreReset(listener)
      })
      try {
        render(makeApolloError('Server error'))

        expect(Sentry.captureException).not.toHaveBeenCalled()
      } finally {
        await act(async () => {
          release()
          await reset
        })
      }

      expect(Sentry.captureException).toHaveBeenCalledOnce()
    })
  })

  it('option absent + data on screen + a genuine failure — throws as before', () => {
    mockResult(onScreen, unavailable())

    expect(() => {
      renderHook(() => useQuery(TEST_DOCUMENT))
    }).toThrow()

    expect(Sentry.captureException).toHaveBeenCalledOnce()
  })

  it('strips keepDataOnError before handing the options to Apollo', () => {
    mockResult(undefined, undefined)

    renderHook(() => useQuery(TEST_DOCUMENT, { keepDataOnError: true, pollInterval: 500 }))

    expect(useApolloQueryMock).toHaveBeenCalledWith(TEST_DOCUMENT, { pollInterval: 500 })
  })
})

// A card whose siblings must survive its failed read returns a genuine failure but still hands an access failure to the boundary. `throwError: false` and the
// default each own one half of this split, so the cases below pin the wiring between them rather than either matrix again.
describe("useQuery throwError: 'access'", () => {
  const onScreen = { __typename: 'Query' }
  const unavailable = () => makeServerError(503, 'Service Unavailable')

  function mockResult(data: unknown, error: unknown) {
    vi.mocked(useApolloQueryMock).mockReturnValue({ data, error, loading: false } as any)
  }

  it.each([
    { data: undefined, name: 'first load' },
    { data: onScreen, name: 'data on screen' },
  ])(
    'a genuine failure ($name) — captured as query_failure, does NOT throw, returns the error',
    ({ data }) => {
      const error = unavailable()
      mockResult(data, error)

      let result: ReturnType<typeof useQuery> | undefined
      expect(() => {
        const { result: hookResult } = renderHook(() =>
          useQuery(TEST_DOCUMENT, { throwError: 'access' }),
        )
        result = hookResult.current
      }).not.toThrow()

      expect(Sentry.captureException).toHaveBeenCalledOnce()
      expect(firstCaptureContext().tags.kind).toBe('query_failure')
      expect(firstCaptureContext().level).toBeUndefined()
      expect(result?.error).toBe(error)
    },
  )

  it('a 403 denial — captured as query_denied at warning, thrown error marked denied', () => {
    mockResult(undefined, makeServerError(403))

    const thrown = captureThrown(() => {
      renderHook(() => useQuery(TEST_DOCUMENT, { throwError: 'access' }))
    })

    expect(Sentry.captureException).toHaveBeenCalledOnce()
    expect(firstCaptureContext()).toMatchObject({
      level: 'warning',
      tags: { kind: 'query_denied' },
    })
    expect(isApolloDenied(thrown)).toBe(true)
  })

  it('an unhandled 401 — captured and thrown, the thrown error NOT marked denied', () => {
    mockResult(undefined, makeServerError(401))
    const handle = vi.fn()

    const thrown = captureThrown(() => {
      renderHook(() => useQuery(TEST_DOCUMENT, { throwError: 'access' }), {
        wrapper: makeWrapper({ canHandle: () => false, handle }),
      })
    })

    expect(Sentry.captureException).toHaveBeenCalledOnce()
    expect(isApolloDenied(thrown)).toBe(false)
    expect(handle).not.toHaveBeenCalled()
  })

  it('a handled 401 — the handler runs, nothing is captured or thrown', () => {
    const unauthenticated = makeServerError(401)
    mockResult(undefined, unauthenticated)
    const handle = vi.fn()

    let result: ReturnType<typeof useQuery> | undefined
    expect(() => {
      const { result: hookResult } = renderHook(
        () => useQuery(TEST_DOCUMENT, { throwError: 'access' }),
        { wrapper: makeWrapper({ canHandle: () => true, handle }) },
      )
      result = hookResult.current
    }).not.toThrow()

    expect(handle).toHaveBeenCalledOnce()
    expect(Sentry.captureException).not.toHaveBeenCalled()
    expect(result).toMatchObject({ data: undefined, error: undefined, loading: true })
  })

  // The recovering kinds: a cancelled request is on its way to a retry, so a card keyed on `!data && error` must not flash its alert.
  it.each([
    { error: () => new DOMException('xyzzy unlisted wording', 'AbortError'), name: 'an abort' },
    {
      error: () => makeApolloError('Store reset while query was in flight'),
      name: 'the store-reset wording',
    },
  ])('$name — neither captured nor thrown, loading-shaped', ({ error }) => {
    mockResult(undefined, error())

    const { result } = renderHook(() => useQuery(TEST_DOCUMENT, { throwError: 'access' }))

    expect(Sentry.captureException).not.toHaveBeenCalled()
    expect(result.current).toMatchObject({ data: undefined, error: undefined, loading: true })
  })

  it('a store reset in flight — any error is loading-shaped, neither captured nor thrown', () => {
    let release: (() => void) | undefined
    const reset = trackStoreReset(
      () =>
        new Promise<void>((resolve) => {
          release = resolve
        }),
    )
    try {
      mockResult(undefined, unavailable())

      const { result } = renderHook(() => useQuery(TEST_DOCUMENT, { throwError: 'access' }))

      expect(Sentry.captureException).not.toHaveBeenCalled()
      expect(result.current).toMatchObject({ data: undefined, error: undefined, loading: true })
    } finally {
      release?.()
    }
    return reset
  })

  // A browser rejects a fetch with these when an edge or proxy answers without CORS headers (a 502/503/504 while pods roll, a rate limit), so with no data
  // the card must get the error to render, not wait: an outage is not a recovery. Still never captured, as every navigation transient is.
  it.each([
    { engine: 'Chromium', message: 'Failed to fetch (api.example.com)' },
    {
      engine: 'Gecko',
      message: 'NetworkError when attempting to fetch resource. (api.example.com)',
    },
    { engine: 'WebKit', message: 'Load failed (api.example.com)' },
  ])(
    '$engine fetch failure, no data — returned as error, neither captured nor thrown',
    ({ message }) => {
      const error = makeApolloError(message, TypeError)
      mockResult(undefined, error)

      // renderHook rethrows anything the hook throws, so reaching the assertions is the not-thrown check.
      const { result } = renderHook(() => useQuery(TEST_DOCUMENT, { throwError: 'access' }))

      expect(Sentry.captureException).not.toHaveBeenCalled()
      expect(result.current).toMatchObject({ data: undefined, error, loading: false })
    },
  )

  // With data on screen the caller keeps what it shows and the error beside it, as under `throwError: false`.
  it.each([
    { error: () => makeServerError(401), name: 'a handled 401' },
    { error: () => makeApolloError('Failed to fetch'), name: 'a navigation abort' },
  ])('$name with data on screen — data and error returned unchanged', ({ error: makeError }) => {
    const error = makeError()
    mockResult(onScreen, error)

    const { result } = renderHook(() => useQuery(TEST_DOCUMENT, { throwError: 'access' }), {
      wrapper: makeWrapper({ canHandle: () => true, handle: vi.fn() }),
    })

    expect(result.current.data).toBe(onScreen)
    expect(result.current.error).toBe(error)
    expect(Sentry.captureException).not.toHaveBeenCalled()
  })

  describe('with keepDataOnError', () => {
    const options = { keepDataOnError: true, throwError: 'access' } as const

    it('data on screen + a genuine failure — kept: data and error returned, captured once, not thrown', () => {
      const error = unavailable()
      mockResult(onScreen, error)

      let result: ReturnType<typeof useQuery> | undefined
      expect(() => {
        const { result: hookResult } = renderHook(() => useQuery(TEST_DOCUMENT, options))
        result = hookResult.current
      }).not.toThrow()

      expect(Sentry.captureException).toHaveBeenCalledOnce()
      expect(result?.data).toBe(onScreen)
      expect(result?.error).toBe(error)
    })

    it('data on screen + a 403 denial — still throws, marked denied', () => {
      mockResult(onScreen, makeServerError(403))

      const thrown = captureThrown(() => {
        renderHook(() => useQuery(TEST_DOCUMENT, options))
      })

      expect(isApolloDenied(thrown)).toBe(true)
    })
  })
})

describe('useQuery recovering verdict', () => {
  const onScreen = { __typename: 'Query' }

  function mockResult(data: unknown, error: unknown) {
    vi.mocked(useApolloQueryMock).mockReturnValue({ data, error, loading: false } as any)
  }

  // The verdict is the one `'access'` turns into a loading shape; every other mode hands the error back in place and reports the same answer beside it.
  it.each([
    { error: () => new DOMException('xyzzy unlisted wording', 'AbortError'), name: 'an abort' },
    {
      error: () => makeApolloError('Store reset while query was in flight'),
      name: 'a store reset',
    },
  ])(
    'throwError: false — $name is recovering, with the error still returned',
    ({ error: makeError }) => {
      const error = makeError()
      mockResult(undefined, error)

      const { result } = renderHook(() => useQuery(TEST_DOCUMENT, { throwError: false }))

      expect(result.current.recovering).toBe(true)
      expect(result.current.error).toBe(error)
    },
  )

  it('throwError: false — a 401 a handler in scope can act on is recovering', () => {
    mockResult(undefined, makeServerError(401))

    const { result } = renderHook(() => useQuery(TEST_DOCUMENT, { throwError: false }), {
      wrapper: makeWrapper({ canHandle: () => true, handle: vi.fn() }),
    })

    expect(result.current.recovering).toBe(true)
  })

  it('the default mode reports it too, for a read that does not throw', () => {
    mockResult(undefined, new DOMException('xyzzy unlisted wording', 'AbortError'))

    const { result } = renderHook(() => useQuery(TEST_DOCUMENT))

    expect(result.current.recovering).toBe(true)
  })

  it.each([
    { error: () => makeServerError(503, 'Service Unavailable'), name: 'a 503' },
    {
      error: () => makeApolloError('Failed to fetch', TypeError),
      name: 'a browser fetch rejection',
    },
    { error: () => makeServerError(401), name: 'a 401 no handler can act on' },
  ])('throwError: false — $name is a permanent failure, not recovering', ({ error: makeError }) => {
    mockResult(undefined, makeError())

    const { result } = renderHook(() => useQuery(TEST_DOCUMENT, { throwError: false }))

    expect(result.current.recovering).toBe(false)
  })

  it('is false with data on screen, whatever the error', () => {
    mockResult(onScreen, new DOMException('xyzzy unlisted wording', 'AbortError'))

    const { result } = renderHook(() => useQuery(TEST_DOCUMENT, { throwError: false }))

    expect(result.current.recovering).toBe(false)
  })

  it('is false with no error', () => {
    mockResult(onScreen, undefined)

    const { result } = renderHook(() => useQuery(TEST_DOCUMENT, { throwError: false }))

    expect(result.current.recovering).toBe(false)
  })
})

describe('useQuery skipToken', () => {
  const idleResult = { data: undefined, error: undefined, loading: false } as any

  it('hands skipToken to Apollo untouched and polls nothing', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(idleResult)

    expect(() => {
      renderHook(() => useQuery(TEST_DOCUMENT, skipToken))
    }).not.toThrow()

    expect(useApolloQueryMock).toHaveBeenCalledWith(TEST_DOCUMENT, skipToken)
    expect(usePolling).toHaveBeenCalledWith(idleResult, undefined)
  })

  it('still strips throwError and reads pollInterval from real options', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(idleResult)
    const variables = { id: 1 }

    renderHook(() => useQuery(TEST_DOCUMENT, { pollInterval: 500, throwError: false, variables }))

    expect(useApolloQueryMock).toHaveBeenCalledWith(TEST_DOCUMENT, { pollInterval: 500, variables })
    expect(usePolling).toHaveBeenCalledWith(idleResult, 500)
  })
})

describe('useQuery over a cache a rejected failure re-read left stale', () => {
  const variables = { id: 1 }
  const idleResult = { data: undefined, error: undefined, loading: false } as any
  const settledResult = { data: { __typename: 'Query' }, error: undefined, loading: false } as any
  const loadingResult = { data: { __typename: 'Query' }, error: undefined, loading: true } as any
  const keptFailure = {
    data: { __typename: 'Query' },
    error: makeServerError(503, 'Service Unavailable'),
    loading: false,
  } as any

  it('reads past the cache while keeping the rest of the options', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(idleResult)
    markStaleCache(client, TEST_DOCUMENT, variables)

    renderHook(() => useQuery(TEST_DOCUMENT, { pollInterval: 500, variables }))

    expect(useApolloQueryMock).toHaveBeenCalledWith(TEST_DOCUMENT, {
      fetchPolicy: 'cache-and-network',
      nextFetchPolicy: 'cache-first',
      pollInterval: 500,
      variables,
    })
  })

  it('also reads past it when the caller asks for cache-first explicitly', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(idleResult)
    markStaleCache(client, TEST_DOCUMENT)

    renderHook(() => useQuery(TEST_DOCUMENT, { fetchPolicy: 'cache-first' }))

    expect(useApolloQueryMock).toHaveBeenCalledWith(TEST_DOCUMENT, {
      fetchPolicy: 'cache-and-network',
      nextFetchPolicy: 'cache-first',
    })
  })

  it('leaves the options untouched with no mark, and when the mark is for other variables', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(idleResult)
    markStaleCache(client, TEST_DOCUMENT, { id: 2 })

    renderHook(() => useQuery(TEST_DOCUMENT, { variables }))

    expect(useApolloQueryMock).toHaveBeenCalledWith(TEST_DOCUMENT, { variables })
  })

  it('keeps the options of a query already mounted when the mark is set under it', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(idleResult)
    const { rerender } = renderHook(() => useQuery(TEST_DOCUMENT, { variables }))

    markStaleCache(client, TEST_DOCUMENT, variables)
    rerender()

    expect(useApolloQueryMock).toHaveBeenLastCalledWith(TEST_DOCUMENT, { variables })
  })

  it("leaves a caller's explicit non-cache-first policy alone", () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(idleResult)
    markStaleCache(client, TEST_DOCUMENT)

    renderHook(() => useQuery(TEST_DOCUMENT, { fetchPolicy: 'network-only' }))

    expect(useApolloQueryMock).toHaveBeenCalledWith(TEST_DOCUMENT, { fetchPolicy: 'network-only' })
  })

  it('leaves a skipped query to Apollo untouched', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(idleResult)
    markStaleCache(client, TEST_DOCUMENT)

    renderHook(() => useQuery(TEST_DOCUMENT, skipToken))

    expect(useApolloQueryMock).toHaveBeenCalledWith(TEST_DOCUMENT, skipToken)
  })

  it("clears the mark once this reader's own network read settles with data", () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(loadingResult)
    markStaleCache(client, TEST_DOCUMENT, variables)
    const { rerender } = renderHook(() => useQuery(TEST_DOCUMENT, { variables }))
    expect(isCacheStale(client, TEST_DOCUMENT, variables)).toBe(true)

    vi.mocked(useApolloQueryMock).mockReturnValue(settledResult)
    rerender()

    expect(isCacheStale(client, TEST_DOCUMENT, variables)).toBe(false)
  })

  it('keeps the mark when a read fails between its loading and a later settled result', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(loadingResult)
    markStaleCache(client, TEST_DOCUMENT, variables)
    const { rerender } = renderHook(() =>
      useQuery(TEST_DOCUMENT, { keepDataOnError: true, variables }),
    )

    vi.mocked(useApolloQueryMock).mockReturnValue(keptFailure)
    rerender()
    vi.mocked(useApolloQueryMock).mockReturnValue(settledResult)
    rerender()

    expect(isCacheStale(client, TEST_DOCUMENT, variables)).toBe(true)
  })

  it('keeps the mark of a variant its reader switched to on a result settled by the cache', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(loadingResult)
    markStaleCache(client, TEST_DOCUMENT, { id: 2 })
    const { rerender } = renderHook(
      ({ id }: { id: number }) => useQuery(TEST_DOCUMENT, { variables: { id } }),
      { initialProps: { id: 1 } },
    )

    vi.mocked(useApolloQueryMock).mockReturnValue(settledResult)
    rerender({ id: 2 })

    expect(isCacheStale(client, TEST_DOCUMENT, { id: 2 })).toBe(true)
  })

  it('reads past the cache when its variables change to a marked variant', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(idleResult)
    markStaleCache(client, TEST_DOCUMENT, variables)
    const { rerender } = renderHook(
      ({ id }: { id: number }) => useQuery(TEST_DOCUMENT, { variables: { id } }),
      { initialProps: { id: 2 } },
    )
    expect(useApolloQueryMock).toHaveBeenLastCalledWith(TEST_DOCUMENT, { variables: { id: 2 } })

    rerender({ id: 1 })

    expect(useApolloQueryMock).toHaveBeenLastCalledWith(TEST_DOCUMENT, {
      fetchPolicy: 'cache-and-network',
      nextFetchPolicy: 'cache-first',
      variables: { id: 1 },
    })
  })

  it('reads past the cache when it stops being skipped', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(idleResult)
    markStaleCache(client, TEST_DOCUMENT)
    const { rerender } = renderHook(
      ({ skip }: { skip: boolean }) => useQuery(TEST_DOCUMENT, skip ? skipToken : {}),
      { initialProps: { skip: true } },
    )
    expect(useApolloQueryMock).toHaveBeenLastCalledWith(TEST_DOCUMENT, skipToken)

    rerender({ skip: false })

    expect(useApolloQueryMock).toHaveBeenLastCalledWith(TEST_DOCUMENT, {
      fetchPolicy: 'cache-and-network',
      nextFetchPolicy: 'cache-first',
    })
  })

  it('does not re-decide for variables equal by value, an undefined key counting as absent', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(idleResult)
    const { rerender } = renderHook(
      ({ next }: { next: Record<string, unknown> }) => useQuery(TEST_DOCUMENT, { variables: next }),
      { initialProps: { next: variables } },
    )

    markStaleCache(client, TEST_DOCUMENT, variables)
    rerender({ next: { ...variables, scopes: undefined } })

    expect(useApolloQueryMock).toHaveBeenLastCalledWith(TEST_DOCUMENT, {
      variables: { id: 1, scopes: undefined },
    })
  })

  it('keys the mark on the client option when one is passed', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(idleResult)
    const other = new ApolloClient({ cache: new InMemoryCache(), link: new MockLink([]) })
    vi.mocked(useApolloClientMock).mockImplementation((override) => override ?? client)
    markStaleCache(other, TEST_DOCUMENT)

    renderHook(() => useQuery(TEST_DOCUMENT, { client: other }))

    expect(useApolloQueryMock).toHaveBeenCalledWith(TEST_DOCUMENT, {
      client: other,
      fetchPolicy: 'cache-and-network',
      nextFetchPolicy: 'cache-first',
    })
    other.stop()
  })

  it('keeps the mark while the read failed beside its data', () => {
    vi.mocked(useApolloQueryMock).mockReturnValue(keptFailure)
    markStaleCache(client, TEST_DOCUMENT, variables)

    renderHook(() => useQuery(TEST_DOCUMENT, { keepDataOnError: true, variables }))

    expect(isCacheStale(client, TEST_DOCUMENT, variables)).toBe(true)
  })

  describe('registering the watcher that keeps failures on screen', () => {
    const unregister = vi.fn()
    let observable: ObservableQuery
    let result: any

    beforeEach(() => {
      vi.mocked(registerKeepDataOnErrorWatcher).mockReturnValue(unregister)
      observable = client.watchQuery({ query: TEST_DOCUMENT })
      result = { ...settledResult, observable }
      vi.mocked(useApolloQueryMock).mockReturnValue(result)
    })

    it('registers its observable while keepDataOnError is on', () => {
      renderHook(() => useQuery(TEST_DOCUMENT, { keepDataOnError: true, variables }))

      expect(registerKeepDataOnErrorWatcher).toHaveBeenCalledExactlyOnceWith(observable)
      expect(unregister).not.toHaveBeenCalled()
    })

    it('does not register a throwError: false watcher without the option', () => {
      renderHook(() => useQuery(TEST_DOCUMENT, { throwError: false, variables }))

      expect(registerKeepDataOnErrorWatcher).not.toHaveBeenCalled()
    })

    it('unregisters on unmount', () => {
      const { unmount } = renderHook(() =>
        useQuery(TEST_DOCUMENT, { keepDataOnError: true, variables }),
      )

      unmount()

      expect(unregister).toHaveBeenCalledOnce()
    })

    it('unregisters when the option turns off', () => {
      const { rerender } = renderHook(
        ({ keep }: { keep: boolean }) =>
          useQuery(TEST_DOCUMENT, { keepDataOnError: keep, variables }),
        { initialProps: { keep: true } },
      )

      rerender({ keep: false })

      expect(unregister).toHaveBeenCalledOnce()
      expect(registerKeepDataOnErrorWatcher).toHaveBeenCalledOnce()
    })

    it('registers the new observable when the query hands back another', () => {
      const { rerender } = renderHook(() =>
        useQuery(TEST_DOCUMENT, { keepDataOnError: true, variables }),
      )
      const next = client.watchQuery({ query: TEST_DOCUMENT })
      vi.mocked(useApolloQueryMock).mockReturnValue({ ...result, observable: next })

      rerender()

      expect(unregister).toHaveBeenCalledOnce()
      expect(registerKeepDataOnErrorWatcher).toHaveBeenLastCalledWith(next)
    })
  })
})
