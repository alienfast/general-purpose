/**
 * WHY: Tests for the shared Apollo Sentry capture helper. Verifies the kind + operation tag contract, extra.message, the WeakMap "reported"
 * marker (set even when the capture is dedupe-suppressed, so the error boundary won't emit an untagged duplicate), the captured event-id lookup, dedupe
 * gating, and cause preservation.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Module mocks (hoisted before imports resolve)
vi.mock('@sentry/nextjs', () => ({
  captureException: vi.fn(),
}))

import { trackStoreReset } from '@alienfast/common/apollo/storeResetWindow'
// Import after mocks
import { CombinedGraphQLErrors, ServerError } from '@apollo/client'
import * as Sentry from '@sentry/nextjs'
import { GraphQLError } from 'graphql'
import {
  captureApolloError,
  getApolloSentryEventId,
  isApolloDenied,
  isApolloNavigationTransient,
  isApolloQueryAbandoned,
  isApolloSentryReported,
} from './captureApolloError.ts'
import { resetMutationErrorDedupe } from './sentryErrorDedupe.ts'

const captureException = vi.mocked(Sentry.captureException)

beforeEach(() => {
  resetMutationErrorDedupe()
  // mockReset (not mockClear) so a mockReturnValue set in one test does not leak into the next.
  captureException.mockReset()
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('captureApolloError', () => {
  it('captures query_failure with kind + query tags and extra.message', () => {
    captureApolloError({
      kind: 'query_failure',
      message: 'boom',
      operationKey: 'GetWidget',
      operationName: 'GetWidget',
    })

    expect(captureException).toHaveBeenCalledTimes(1)
    const [err, ctx] = captureException.mock.calls[0]
    expect(err).toBeInstanceOf(Error)
    expect((err as Error).message).toBe('boom')
    expect(ctx).toEqual({
      extra: { message: 'boom' },
      tags: { kind: 'query_failure', query: 'GetWidget' },
    })
  })

  it('captures mutation_failure with kind + mutation tags', () => {
    captureApolloError({
      kind: 'mutation_failure',
      message: 'nope',
      operationKey: 'SaveWidget',
      operationName: 'SaveWidget',
    })

    const [, ctx] = captureException.mock.calls[0]
    expect(ctx).toMatchObject({ tags: { kind: 'mutation_failure', mutation: 'SaveWidget' } })
  })

  it('uses the mutation tag field for mutation_timeout', () => {
    captureApolloError({
      kind: 'mutation_timeout',
      message: 'slow',
      operationKey: 'SaveWidget',
      operationName: 'SaveWidget',
    })

    const [, ctx] = captureException.mock.calls[0]
    expect(ctx).toMatchObject({ tags: { kind: 'mutation_timeout', mutation: 'SaveWidget' } })
  })

  it('returns an Error that is always marked reported (captured case)', () => {
    const e = captureApolloError({
      kind: 'query_failure',
      message: 'x',
      operationKey: 'Q',
      operationName: 'Q',
    })

    expect(e).toBeInstanceOf(Error)
    expect(isApolloSentryReported(e)).toBe(true)
  })

  it('suppresses a duplicate within the dedupe window but still marks the returned Error', () => {
    const first = captureApolloError({
      kind: 'mutation_failure',
      message: 'dupe',
      operationKey: 'Op',
      operationName: 'Op',
    })
    const second = captureApolloError({
      kind: 'mutation_failure',
      message: 'dupe',
      operationKey: 'Op',
      operationName: 'Op',
    })

    // Second identical capture is suppressed within the window…
    expect(captureException).toHaveBeenCalledTimes(1)
    // …but both returned errors are still marked, so the boundary never double-reports.
    expect(isApolloSentryReported(first)).toBe(true)
    expect(isApolloSentryReported(second)).toBe(true)
  })

  it('never dedupes when operationKey is null (anonymous operations)', () => {
    captureApolloError({
      kind: 'query_failure',
      message: 'same',
      operationKey: null,
      operationName: 'unknown operation',
    })
    captureApolloError({
      kind: 'query_failure',
      message: 'same',
      operationKey: null,
      operationName: 'unknown operation',
    })

    expect(captureException).toHaveBeenCalledTimes(2)
  })

  it('preserves cause on Error.cause when provided', () => {
    const cause = new Error('root')
    const e = captureApolloError({
      cause,
      kind: 'query_failure',
      message: 'wrap',
      operationKey: 'Q',
      operationName: 'Q',
    })

    expect((e as Error).cause).toBe(cause)
  })

  it('omits cause when undefined', () => {
    const e = captureApolloError({
      kind: 'query_failure',
      message: 'no cause',
      operationKey: 'Q',
      operationName: 'Q',
    })

    expect((e as Error).cause).toBeUndefined()
  })
})

describe('captureApolloError — denial kinds', () => {
  it('captures query_denied at warning under the query tag field', () => {
    captureApolloError({
      kind: 'query_denied',
      message: 'denied',
      operationKey: 'GetWidget',
      operationName: 'GetWidget',
    })

    const [, ctx] = captureException.mock.calls[0]
    expect(ctx).toEqual({
      extra: { message: 'denied' },
      level: 'warning',
      tags: { kind: 'query_denied', query: 'GetWidget' },
    })
  })

  it('captures mutation_denied at warning under the mutation tag field', () => {
    captureApolloError({
      kind: 'mutation_denied',
      message: 'denied',
      operationKey: 'SaveWidget',
      operationName: 'SaveWidget',
    })

    const [, ctx] = captureException.mock.calls[0]
    expect(ctx).toMatchObject({
      level: 'warning',
      tags: { kind: 'mutation_denied', mutation: 'SaveWidget' },
    })
  })

  it('marks the returned Error denied, and only for a denial kind', () => {
    const denied = captureApolloError({
      kind: 'query_denied',
      message: 'denied',
      operationKey: 'Q',
      operationName: 'Q',
    })
    const failed = captureApolloError({
      kind: 'query_failure',
      message: 'boom',
      operationKey: 'Q',
      operationName: 'Q',
    })

    expect(isApolloDenied(denied)).toBe(true)
    expect(isApolloDenied(failed)).toBe(false)
  })

  // The marker must survive dedupe suppression for the same reason the reported marker does: the boundary reads it
  // off whatever was thrown, and a retry within the window still has to render the denied page.
  it('marks the returned Error denied even when the capture is dedupe-suppressed', () => {
    captureApolloError({
      kind: 'query_denied',
      message: 'dupe',
      operationKey: 'Q',
      operationName: 'Q',
    })
    const second = captureApolloError({
      kind: 'query_denied',
      message: 'dupe',
      operationKey: 'Q',
      operationName: 'Q',
    })

    expect(captureException).toHaveBeenCalledTimes(1)
    expect(isApolloDenied(second)).toBe(true)
  })
})

describe('captureApolloError — kinds by status', () => {
  const serverError = (status: number, bodyText: string) =>
    new ServerError(`Response not successful: Received status code ${status}`, {
      bodyText,
      response: new Response(bodyText, { status }),
    })

  it('keeps each status on its own kind and severity', () => {
    captureApolloError({
      cause: serverError(500, 'boom'),
      kind: 'mutation_failure',
      message: 'm',
      operationKey: 'A',
      operationName: 'A',
    })
    captureApolloError({
      cause: serverError(
        403,
        JSON.stringify({ errors: [{ message: 'You are not authorized to perform this action.' }] }),
      ),
      kind: 'query_failure',
      message: 'q',
      operationKey: 'B',
      operationName: 'B',
    })

    expect(captureException.mock.calls[0][1]).toEqual({
      extra: { message: 'm' },
      tags: { kind: 'mutation_failure', mutation: 'A' },
    })
    expect(captureException.mock.calls[1][1]).toMatchObject({
      level: 'warning',
      tags: { kind: 'query_denied', query: 'B' },
    })
  })
})

describe('isApolloDenied', () => {
  it('is false for unmarked errors and non-objects', () => {
    expect(isApolloDenied(new Error('plain'))).toBe(false)
    expect(isApolloDenied(undefined)).toBe(false)
    expect(isApolloDenied('str')).toBe(false)
    expect(isApolloDenied(null)).toBe(false)
  })
})

describe('isApolloSentryReported', () => {
  it('is false for unmarked errors and non-objects', () => {
    expect(isApolloSentryReported(new Error('plain'))).toBe(false)
    expect(isApolloSentryReported(undefined)).toBe(false)
    expect(isApolloSentryReported('str')).toBe(false)
    expect(isApolloSentryReported(null)).toBe(false)
  })
})

describe('getApolloSentryEventId', () => {
  it('returns the Sentry event id for a captured error', () => {
    captureException.mockReturnValue('evt-abc')
    const e = captureApolloError({
      kind: 'query_failure',
      message: 'boom',
      operationKey: 'GetWidget',
      operationName: 'GetWidget',
    })
    expect(getApolloSentryEventId(e)).toBe('evt-abc')
  })

  it('returns undefined when the capture was dedupe-suppressed', () => {
    captureException.mockReturnValue('evt-abc')
    captureApolloError({
      kind: 'mutation_failure',
      message: 'dupe',
      operationKey: 'Op',
      operationName: 'Op',
    })
    const second = captureApolloError({
      kind: 'mutation_failure',
      message: 'dupe',
      operationKey: 'Op',
      operationName: 'Op',
    })
    // Second is suppressed → no capture → no stored id, but it is still a marked (reported) error so the boundary still defers.
    expect(isApolloSentryReported(second)).toBe(true)
    expect(getApolloSentryEventId(second)).toBeUndefined()
  })

  it('returns undefined for an unmarked error or non-object', () => {
    expect(getApolloSentryEventId(new Error('plain'))).toBeUndefined()
    expect(getApolloSentryEventId(undefined)).toBeUndefined()
    expect(getApolloSentryEventId(null)).toBeUndefined()
  })
})

describe('captureApolloError — navigation transients', () => {
  const abort = () => new DOMException('xyzzy unlisted wording', 'AbortError')

  it('captures nothing for a query abort, yet marks the Error Apollo-owned and transient', () => {
    const e = captureApolloError({
      cause: abort(),
      kind: 'query_failure',
      message: 'AbortError: xyzzy unlisted wording',
      operationKey: 'GetWidget',
      operationName: 'GetWidget',
    })

    expect(captureException).not.toHaveBeenCalled()
    expect(isApolloSentryReported(e)).toBe(true)
    expect(isApolloNavigationTransient(e)).toBe(true)
  })

  it('does not consume the dedupe slot, so a real failure with the same key and message is captured', () => {
    captureApolloError({
      cause: abort(),
      kind: 'query_failure',
      message: 'same message',
      operationKey: 'GetWidget',
      operationName: 'GetWidget',
    })
    const boom = new Error('boom')
    const real = captureApolloError({
      cause: boom,
      kind: 'query_failure',
      message: 'same message',
      operationKey: 'GetWidget',
      operationName: 'GetWidget',
    })

    // The one capture must be the real failure: with the abort captured instead, the count alone would still read 1.
    expect(captureException).toHaveBeenCalledTimes(1)
    expect(captureException.mock.calls[0]?.[0]).toBe(real)
    expect(real.cause).toBe(boom)
    expect(isApolloNavigationTransient(real)).toBe(false)
  })

  it('still captures an aborted mutation: the write is indeterminate, never noise', () => {
    const e = captureApolloError({
      cause: abort(),
      kind: 'mutation_failure',
      message: 'AbortError: xyzzy unlisted wording',
      operationKey: 'SaveWidget',
      operationName: 'SaveWidget',
    })

    expect(captureException).toHaveBeenCalledTimes(1)
    expect(isApolloNavigationTransient(e)).toBe(false)
  })

  it('still captures a query failure whose cause is not an Error-like value', () => {
    const e = captureApolloError({
      cause: 'Failed to fetch',
      kind: 'query_failure',
      message: 'Failed to fetch',
      operationKey: 'GetWidget',
      operationName: 'GetWidget',
    })

    expect(captureException).toHaveBeenCalledTimes(1)
    expect(isApolloNavigationTransient(e)).toBe(false)
  })

  it('still captures a genuine GraphQL error on a query', () => {
    const e = captureApolloError({
      cause: new CombinedGraphQLErrors({ errors: [new GraphQLError('Load failed')] }),
      kind: 'query_failure',
      message: 'Load failed',
      operationKey: 'GetWidget',
      operationName: 'GetWidget',
    })

    expect(captureException).toHaveBeenCalledTimes(1)
    expect(isApolloNavigationTransient(e)).toBe(false)
  })
})

describe('isApolloQueryAbandoned', () => {
  const capture = (kind: 'mutation_failure' | 'query_failure', cause: unknown) =>
    captureApolloError({
      cause,
      kind,
      message: 'm',
      operationKey: 'GetWidget',
      operationName: 'GetWidget',
    })

  it('is true for an aborted query', () => {
    const e = capture('query_failure', new DOMException('xyzzy unlisted wording', 'AbortError'))
    expect(isApolloQueryAbandoned(e)).toBe(true)
  })

  it('is true for the store-reset cancel Apollo raises', () => {
    const e = capture('query_failure', new Error('Store reset while query was in flight'))
    expect(isApolloNavigationTransient(e)).toBe(true)
    expect(isApolloQueryAbandoned(e)).toBe(true)
    expect(captureException).not.toHaveBeenCalled()
  })

  it('is true for any non-TypeError cause while the store-reset window is open', async () => {
    let finish: () => void = () => undefined
    const window = trackStoreReset(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    try {
      expect(isApolloQueryAbandoned(capture('query_failure', new Error('anything at all')))).toBe(
        true,
      )
    } finally {
      finish()
      await window
    }
  })

  it('is false for a network failure, which stays unreported yet still owes the user a toast', () => {
    const e = capture('query_failure', new TypeError('Failed to fetch'))
    expect(isApolloNavigationTransient(e)).toBe(true)
    expect(isApolloQueryAbandoned(e)).toBe(false)
    expect(captureException).not.toHaveBeenCalled()
  })

  it('is false for a genuine query failure', () => {
    const e = capture('query_failure', new Error('boom'))
    expect(isApolloQueryAbandoned(e)).toBe(false)
    expect(captureException).toHaveBeenCalledTimes(1)
  })

  it('is false for an aborted mutation', () => {
    const e = capture('mutation_failure', new DOMException('xyzzy', 'AbortError'))
    expect(isApolloQueryAbandoned(e)).toBe(false)
  })

  it('is false for an Error never passed through captureApolloError, and for non-Errors', () => {
    expect(isApolloQueryAbandoned(new DOMException('xyzzy', 'AbortError'))).toBe(false)
    expect(isApolloQueryAbandoned(undefined)).toBe(false)
    expect(isApolloQueryAbandoned(null)).toBe(false)
    expect(isApolloQueryAbandoned('AbortError')).toBe(false)
  })
})

describe('isApolloNavigationTransient', () => {
  it('is false for unmarked errors and non-objects', () => {
    expect(isApolloNavigationTransient(new Error('plain'))).toBe(false)
    expect(isApolloNavigationTransient(undefined)).toBe(false)
    expect(isApolloNavigationTransient('str')).toBe(false)
    expect(isApolloNavigationTransient(null)).toBe(false)
  })
})
