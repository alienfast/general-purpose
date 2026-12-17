'use client'

import {
  isApolloNavigationError,
  isRecoveringNavigationError,
} from '@alienfast/common/apollo/apolloNavigationErrors'
import { findQueryName } from '@alienfast/common/apollo/findQueryName'
import { resolveApolloErrorMessage } from '@alienfast/common/apollo/resolveApolloErrorMessage'
import { isStoreResetting, subscribeStoreReset } from '@alienfast/common/apollo/storeResetWindow'
import { Logger } from '@alienfast/logger'
import {
  type DocumentNode,
  NetworkStatus,
  type OperationVariables,
  type TypedDocumentNode,
} from '@apollo/client'
import {
  type SkipToken,
  skipToken,
  useApolloClient,
  useQuery as useApolloQuery,
} from '@apollo/client/react'
import { equal } from '@wry/equality'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { captureApolloError, isApolloNavigationTransient } from './captureApolloError.ts'
import { isForbiddenError } from './isForbiddenError.ts'
import { isUnauthenticatedError } from './isUnauthenticatedError.ts'
import { clearStaleCache, isCacheStale } from './staleCache.ts'
import { registerKeepDataOnErrorWatcher } from './supersedeRefetch.ts'
import { useUnauthenticatedHandler } from './UnauthenticatedHandlerContext.tsx'
import { usePolling } from './usePolling.tsx'

const log = Logger.get('useQuery')

const notResetting = () => false

// query_failure kind + operation tag so Sentry groups per-operation and beforeSend can PII-scrub the message. captureApolloError itself upgrades
// the kind to query_denied (and warning severity) when `error` is a genuine 403 denial — callers always pass the base kind.
function captureQueryFailure(query: DocumentNode, error: unknown, message: string) {
  const queryName = findQueryName(query)
  return captureApolloError({
    cause: error,
    kind: 'query_failure',
    message,
    operationKey: queryName,
    operationName: queryName ?? 'unknown operation',
  })
}

export type UseQueryResult<TData, TVariables extends OperationVariables> = useApolloQuery.Result<
  TData,
  TVariables,
  'empty' | 'complete' | 'streaming',
  Partial<TVariables>
> & {
  /**
   * The failed read is on its way to recovering rather than failing, and nothing is on screen: a cancelled request (an abort, a store reset), or a 401 a
   * handler in scope can act on. False when there is no error, when `data` is on screen, and for a browser fetch rejection (`Failed to fetch`), which from
   * the client is indistinguishable from an edge outage.
   */
  recovering: boolean
  /**
   * `isApolloNavigationError(error)` evaluated against the store-reset window this hook subscribes to, in every `throwError` mode. Render code reads it
   * instead of calling the classifier, because a component's own call is cached by the compiler on `error` and never sees the window close. Unlike
   * `recovering`, it also covers the fetch-failure wordings. False when there is no error.
   */
  navigationTransient: boolean
}

/**
 * This hook enhances the apollo useQuery by:
 *  - providing error handling
 *  - providing automated polling control when tabs are inactive
 *
 * Pass `skipToken` in place of the options to skip the query (Apollo's `skip` option is deprecated): the options object
 * then exists only when the query runs, so its `variables` narrow without non-null assertions.
 */
export function useQuery<TData = any, TVariables extends OperationVariables = OperationVariables>(
  query: TypedDocumentNode<TData, TVariables>,
  options:
    | (Omit<useApolloQuery.Options<TData, TVariables>, 'skip'> & {
        /**
         * - `true` (default): throw a failed read to the error boundary.
         * - `false`: capture it and return `error` for the caller to render, denials and unhandled 401s included.
         * - `'access'`: throw only a 403 denial or an unhandled 401, as the default does (a thrown denial or 401 keeps its denied/reported marks,
         *   which a raw rethrow of `error` loses); capture and return every other failure as `false` does — for a card whose siblings must survive its
         *   failed read.
         *   With no data on screen, `error` is surfaced for every failure except the recovering kinds — a handled 401, a cancelled request (an abort,
         *   Apollo's store-reset abort) and any error that lands while a store reset's window is open (judged again when the window closes) — which
         *   return a loading-shaped result (`!data && !error`: render nothing or wait). A browser fetch rejection (`Failed to fetch`) is not recovering:
         *   it is returned as `error`, uncaptured.
         */
        throwError?: boolean | 'access'
        /**
         * Return, rather than throw, a genuine error while an earlier read's data is still on screen — for a page- or dialog-level watcher whose
         * post-write re-reads must not take what it shows down to the error boundary; `useRefreshFailed` turns the kept error into a sticky warning
         * flag. A first load that fails is routed by `throwError` (thrown under the default, returned under `'access'` or `false`); a 403 denial and an
         * unhandled 401 still throw, so a thrown denial or 401 keeps its denied/reported marks, which a caller rethrowing the raw `error` would lose.
         * Only the first failure of a streak is captured.
         * A post-write re-read (`supersedeRefetch.ts`) that fails and is kept also marks the query stale (`staleCache.ts`), so a remount under the same client
         * reads past the cache that still holds the pre-write values; a poll or a Reload `refetch()` failure does not.
         */
        keepDataOnError?: boolean
      })
    | Record<string, never>
    | SkipToken = {},
): UseQueryResult<TData, TVariables> {
  // skipToken is a symbol: destructuring it yields `{}` (which would run the query) and `'pollInterval' in` it throws,
  // so it must reach Apollo untouched.
  const skipped = options === skipToken
  const { throwError, keepDataOnError, ...apolloOptions } = skipped ? {} : options
  const client = useApolloClient(apolloOptions.client)
  const variables = apolloOptions.variables
  const fetchPolicy = apolloOptions.fetchPolicy
  // A cache-first mount over a cache a failed post-write re-read left stale (staleCache.ts) reads past it. cache-and-network shows the cached values while the
  // read is out and keeps them beside a failure (the refresh-failed banner), where network-only would drop them.
  const wantsPastCache =
    !skipped &&
    (fetchPolicy ?? 'cache-first') === 'cache-first' &&
    isCacheStale(client, query, variables)
  // Decided when the query mounts or its document, variables or skip state change, not on every render: a mark set under a watcher already on screen leaves its
  // options alone, and the re-reads that follow hand those options back.
  const [decision, setDecision] = useState({
    fetchPolicy,
    query,
    readsPastCache: wantsPastCache,
    skipped,
    variables,
  })
  let readsPastCache = decision.readsPastCache
  if (
    decision.skipped !== skipped ||
    decision.query !== query ||
    !equal(decision.variables, variables) ||
    decision.fetchPolicy !== fetchPolicy
  ) {
    readsPastCache = wantsPastCache
    setDecision({ fetchPolicy, query, readsPastCache, skipped, variables })
  }
  const typedApolloOptions = skipped
    ? skipToken
    : ({
        ...apolloOptions,
        ...(readsPastCache && {
          fetchPolicy: 'cache-and-network',
          nextFetchPolicy: 'cache-first',
        }),
      } as useApolloQuery.Options<TData, TVariables>)
  const result = useApolloQuery<TData, TVariables>(query, typedApolloOptions)
  const pollInterval = !skipped && 'pollInterval' in options ? options.pollInterval : undefined
  usePolling<TData, TVariables>(result, pollInterval)
  const handler = useUnauthenticatedHandler()

  // deal with errors
  const { error } = result
  const message = error ? resolveApolloErrorMessage(error) : ''
  // The window's close changes nothing in `result`, so this subscribes and the classification below reads the subscribed value: an error classified as a
  // reset's cancellation while the window was open is judged again when it closes. The `resetting ||` terms repeat the classifiers' own window check on
  // purpose: they make the compiler's cache guards key on `resetting`, so do not drop them as redundant.
  const resetting = useSyncExternalStore(subscribeStoreReset, isStoreResetting, notResetting)
  const navigationTransient = !!error && (resetting || isApolloNavigationError(error))

  // Whether a handler in scope can actually act on this 401. Decided once, in render, so the branch below and the
  // effect can never disagree — a handler that answers false leaves the 401 on the default path in the same render.
  const unauthenticated = !!error && isUnauthenticatedError(error)
  const handled = unauthenticated && !!handler && handler.canHandle()
  // A 403 is a signed-in caller denied this page, so it is neither a defect nor recoverable by refreshing.
  const denied = !!error && isForbiddenError(error)

  // Apollo 4 keeps the previous `data` beside `error` when a same-variables re-read fails (ObservableQuery's network error arm spreads the previous
  // result) and empties it otherwise, so `data` is exactly what the caller still has on screen. A denial or an unauthenticated caller never keeps it.
  const keptOnScreen =
    !!error && !!keepDataOnError && result.data !== undefined && !denied && !unauthenticated

  // Whether this hook throws a failure it does not handle in place. 'access' throws only the access failures, each of which replaces the page, so
  // every other failure takes the same path as `throwError: false`.
  const immediate =
    !keptOnScreen && (throwError === 'access' ? denied || unauthenticated : throwError !== false)

  // Invoking the handler is a side effect (it may refresh the session or broadcast sign-out) and must not run during
  // render. `handled` is decided once, in render, and this effect only acts on that verdict — it never re-evaluates
  // canHandle() itself, so the render branch below and this effect can never disagree about whether to suppress.
  //
  // Keyed on `error` itself, not just `handled`: Apollo's useQuery (useResult in useQuery.js) only replaces
  // resultData.current — and so only returns a new `error` reference — when a network emission actually changes the
  // result, so a re-render with no new response (a parent state change, Strict Mode's dev double-invoke) reuses the
  // same reference and the same `handled` value, while a refetch that 401s again produces a new reference and must
  // re-fire this effect.
  //
  // Every listed dependency must be READ in the body, not merely listed — Biome's exhaustive-deps auto-fix in
  // `pnpm check` strips a listed-but-unread dependency, leaving a boolean-keyed effect that never re-fires on a
  // second 401 reference.
  useEffect(() => {
    if (error && handled) handler?.handle()
  }, [error, handled, handler])

  // A kept failure is never thrown, so its capture is not tied to a render that must throw: it runs once per streak. `error` outlives the failed read until the
  // next settled one, and each failed poll tick brings a new reference, so keying on the reference or relying on captureApolloError's 5s dedupe alone would
  // re-report one outage per re-render and per tick. Apollo clears `error` while a poll is in flight, so only a settled success ends the streak.
  const keptFailure = keptOnScreen && !navigationTransient
  const loading = result.loading
  const settled = !error && result.data !== undefined && !loading
  const lastKeptMessage = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (keptFailure) {
      if (lastKeptMessage.current === message) return
      const captured = captureQueryFailure(query, error, message)
      // The capture classifies the failure again, so a store reset opened since the render can suppress it: that streak is not reported yet.
      if (!isApolloNavigationTransient(captured)) lastKeptMessage.current = message
    } else if (settled) {
      lastKeptMessage.current = undefined
    }
  }, [keptFailure, settled, error, message, query])

  // Registered for as long as this watcher keeps failures, so a failed post-write re-read of its query marks it stale (supersedeRefetch.ts).
  useEffect(() => {
    if (!keepDataOnError) return
    return registerKeepDataOnErrorWatcher(result.observable)
  }, [keepDataOnError, result.observable])

  // A mark is cleared by this reader's own network read answering, never by a settled result alone: a cache write from another document emits a complete result
  // with `loading: false` although this one was never re-read. A read over the network renders `loading` before its answer (see useRefreshFailed), so the
  // settled result that follows a loading one, in the same decision, with no failure between, is that answer.
  const networkRead = useRef<typeof decision | undefined>(undefined)
  useEffect(() => {
    if (loading) {
      networkRead.current = decision
    } else if (error) {
      networkRead.current = undefined
    } else if (settled) {
      if (networkRead.current === decision) clearStaleCache(client, query, decision.variables)
      networkRead.current = undefined
    }
  }, [loading, error, settled, decision, client, query])

  if (error) {
    if (navigationTransient) {
      // Errors expected during page navigation (signout, tenant switch, etc.) when in-flight requests are aborted. See isApolloNavigationError
      // in @alienfast/common/apollo/apolloNavigationErrors for what counts. Transient: never capture, never throw.
      log.info(message)
    } else if (handled) {
      // 401 = anonymous caller hit a raising authorization gate (an expired session is one cause, not the only one). A
      // handler that CAN act owns recovery immediately, so capturing or throwing here would race it and land the user on the error boundary instead.
      log.info(message)
    } else {
      // A 403 still captures and still throws — captureApolloError marks the thrown Error denied, and an error boundary can render
      // the denied page off that marker, which is what keeps every page's own error handling unchanged.
      if (denied) log.info(message)
      else log.error(message)
      // Capture happens for genuine errors REGARDLESS of throwError so `throwError: false` callers do not lose Sentry observability. Only the THROW is
      // gated on throwError. The returned Error is marked reported, so when we DO throw it the error
      // boundary (Next.js `error.tsx` / `global-error.tsx`) skips re-capturing it (isApolloSentryReported) and exactly one event fires.
      // On the capture-then-render path (`immediate` false) the marked Error is never thrown — the caller renders `result.error` — so there is no
      // double capture. A persistently-erroring mounted component re-runs this each render; captureApolloError dedupes on operationKey:message within a
      // 5s window, so a named operation emits ~one Sentry event per window (not one per render). A kept failure (keepDataOnError) captures in the effect above.
      if (!keptOnScreen) {
        const captured = captureQueryFailure(query, error, message)
        if (immediate) throw captured
      }
    }
  }

  // `'access'` with no data on screen: a handled 401 and a cancelled request (an abort, a store reset) are recovering rather than
  // failing, so they take a loading shape, and a card keyed on `!data && error` does not flash its failure alert through a
  // recovery that `throwError: false` renders as nothing. A fetch the browser rejected is not one of them: an edge or proxy
  // answer without CORS headers (a 502/503/504 while pods roll, a rate limit) surfaces that way, and a card waiting on it would
  // stay empty for the whole outage, so it is returned as `error` (still uncaptured, as every navigation transient is).
  //
  // The verdict is computed in every mode and returned as `recovering`, so a caller that handles the error in place (`throwError: false`) reads the same
  // answer instead of re-deriving it; only the loading shape is `'access'`'s.
  const recovering =
    result.data === undefined &&
    ((!!error && navigationTransient && (resetting || isRecoveringNavigationError(error))) ||
      handled)
  if (throwError === 'access' && recovering) {
    return {
      ...result,
      data: undefined,
      dataState: 'empty',
      error: undefined,
      loading: true,
      navigationTransient,
      networkStatus: NetworkStatus.loading,
      recovering,
    }
  }

  return { ...result, navigationTransient, recovering }
}
