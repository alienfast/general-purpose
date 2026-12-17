// Of the patterns below, only 'Store reset while query was in flight' is Apollo's own InvariantError wording, which Apollo does not export as a constant. The rest are
// platform strings a browser engine (or, for 'Network request aborted', a bundled third-party script) surfaces for the same class of failure.
//
// The store-reset aborts these patterns describe are also caught structurally, before any text is read, but only while the reset's window is open (see
// storeResetWindow.ts). A caller that judges an error again once the window closes recognises the abort by this file's wording alone.
//
// Production builds of @apollo/client strip every invariant's wording and throw a numeric code instead ("An error occurred! ... go.apollo.dev/c/err#{version,message:<n>}").
// That number is positional, so a patch release that adds an invariant renumbers every later one, and a predicate keyed on it breaks on a routine bump.
// loadErrorMessages() below installs Apollo's own code-to-wording table, so a production invariant carries the same readable message as a development one. It lives in
// this module, not at a call site, so nothing can classify an Apollo error without the wording being loaded first. The cost is that the table ships to the browser.
// apolloNavigationErrors.test.ts builds the real store-reset error from the installed package to prove the wording still exists there.
//
// Three of the patterns are one failure, a fetch that never completed, worded differently by each browser engine, so an engine missing from the list degrades that
// whole platform on its own. A new fetch-failure wording needs all three engines answered. An abort is not one of these: it classifies by its standardized
// `AbortError` name (isAbortError), so no engine's abort wording is listed here and none needs adding.
//
// Tradeoff: the fetch-failure wordings and 'Network request aborted' also describe what a genuine backend outage looks like from the client. Treating them as expected
// transients means a sustained outage degrades query-driven UIs silently rather than reaching error reporting, accepted because the client cannot tell them from the
// aborts that fire during a normal sign-out or tenant switch. A mutation's transport failure is not swallowed this way: see APOLLO_SENTRY_IGNORE_PATTERNS below. A
// caller that must show an outage rather than wait one out narrows with isRecoveringNavigationError, which keeps only the cancelled kinds.
//
// 'Load failed' (WebKit) widens that tradeoff further than the others do: matching is `message.includes(p)`, and it is shorter and less specific. isApolloNavigationError
// keeps that looseness from misclassifying a GraphQL error response; a caller holding the error object rather than a resolved string must go through it.
import { CombinedGraphQLErrors, type ErrorLike } from '@apollo/client'
import { loadErrorMessages } from '@apollo/client/dev'
import { isAbortError } from './isAbortError.ts'
import { resolveApolloErrorMessage } from './resolveApolloErrorMessage.ts'
import { isStoreResetting } from './storeResetWindow.ts'

loadErrorMessages()

const ENGINE_FETCH_FAILURE_WORDINGS = [
  'NetworkError when attempting to fetch resource', // Gecko
  'Failed to fetch', // Chromium
  'Load failed', // WebKit
] as const

const ENGINE_FETCH_FAILURE_SET: ReadonlySet<string> = new Set(ENGINE_FETCH_FAILURE_WORDINGS)

// The wordings of a request that was cancelled, as opposed to one the network lost: the caller is recovering, not failing.
const RECOVERING_WORDINGS = [
  'Network request aborted',
  'Store reset while query was in flight',
] as const

export const APOLLO_NAVIGATION_ERROR_PATTERNS = [
  RECOVERING_WORDINGS[0],
  ...ENGINE_FETCH_FAILURE_WORDINGS,
  RECOVERING_WORDINGS[1],
] as const

// Wording-only: this sees no shape, so it will happily match a CombinedGraphQLErrors' joined server message against
// WebKit's 'Load failed', which is short and generic. Module-private for exactly that reason — a caller must go through
// classify below, which checks the reset window and the error's shape before ever reaching this.
const matchesWording = (message: string, patterns: readonly string[]): boolean =>
  patterns.some((p) => message.includes(p))

const classify = (error: ErrorLike, patterns: readonly string[]): boolean => {
  if (isStoreResetting()) {
    return true
  }
  if (CombinedGraphQLErrors.is(error)) {
    return false
  }
  if (isAbortError(error)) {
    return true
  }
  return matchesWording(resolveApolloErrorMessage(error), patterns)
}

// Order matters. The reset window comes first and reads nothing from the error: it keeps a store reset we initiated off the error page even when the abort surfaces as a
// completed-looking response, for example resetStore() racing a GraphQL error response returned with HTTP 200 during the refetch burst. Only once the window is closed does
// shape matter: a CombinedGraphQLErrors is a completed server response, never a store-reset artifact, so it is excluded before any wording is read. An abort is then
// classified by its name. A bare platform error (a WebKit 'Load failed') falls through to the wording matcher, which has no shape awareness of its own.
//
// CombinedGraphQLErrors.is is a branded-symbol check, so an error reconstructed across a serialization boundary (a worker, a persisted or replayed error) loses the brand
// and falls back to wording instead of being excluded by shape.
export const isApolloNavigationError = (error: ErrorLike): boolean =>
  classify(error, APOLLO_NAVIGATION_ERROR_PATTERNS)

/**
 * The part of isApolloNavigationError that is a cancelled request rather than a lost one: a store reset, an abort, or the
 * third-party 'Network request aborted'. Excludes the engine fetch-failure wordings, which a browser also raises when an edge
 * or proxy answer without CORS headers (a 502/503/504 during a rollout, a rate limit) is rejected: from the client that is a
 * real outage, and a caller that waits out a recovering request must show it, not wait on it forever.
 */
export const isRecoveringNavigationError = (error: ErrorLike): boolean =>
  classify(error, RECOVERING_WORDINGS)

/**
 * APOLLO_NAVIGATION_ERROR_PATTERNS minus the engine fetch-failure wordings: the subset that is safe to spread into Sentry's global `ignoreErrors`, whose substring match
 * screens every client-side event, not only Apollo's, before `beforeSend` runs. An engine's fetch-failure wording is what a capture carries when a write's transport fails
 * (an indeterminate write), and what a CSP/CORS/SRI-blocked request surfaces; leaving the wordings out lets both through on every engine.
 *
 * Neither remaining pattern is a fetch failure. 'Network request aborted' is a third-party script's wording, never a fetch-API message. 'Store reset while query was in
 * flight' is the abort Apollo raises when resetStore/clearStore cancels a query fetch, never a mutation's own request. It does reach a mutation through refetchQueries: a
 * mutation awaiting its refetch rejects with it when the store is reset mid-refetch. The mutation's own response had already arrived by then, so the dropped event describes
 * a discarded refetch, not a write whose outcome is unknown.
 *
 * Derived rather than hand-listed, so a pattern added to APOLLO_NAVIGATION_ERROR_PATTERNS reaches this list by default: before adding one, check that no blocked request,
 * and no failed mutation whose write may not have landed, can carry it, or put it in the engine group above.
 */
export const APOLLO_SENTRY_IGNORE_PATTERNS: readonly string[] =
  APOLLO_NAVIGATION_ERROR_PATTERNS.filter((p) => !ENGINE_FETCH_FAILURE_SET.has(p))
