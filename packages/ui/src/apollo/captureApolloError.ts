import { isApolloNavigationError } from '@alienfast/common/apollo/apolloNavigationErrors'
import {
  isDocumentValidationError,
  resolveApolloErrorDetail,
} from '@alienfast/common/apollo/resolveApolloErrorMessage'
import { isErrorLike } from '@apollo/client/errors'
import * as Sentry from '@sentry/nextjs'

import { isForbiddenError } from './isForbiddenError.ts'
import { shouldCaptureMutationError } from './sentryErrorDedupe.ts'

/**
 * Sentry `kind` tag values for Apollo client-side failure events. Narrowing the union prevents silent typo regressions (e.g. `mutation_timout`) that would
 * fragment Sentry-side filtering on the tag.
 */
export type ApolloSentryKind =
  | 'mutation_denied'
  | 'mutation_failure'
  | 'mutation_timeout'
  | 'query_denied'
  | 'query_failure'

/**
 * The kinds that represent an authorization denial (HTTP 403) rather than a malfunction. They are captured at
 * `warning` instead of `error` — a denied caller is the gate working, not a defect — but they are NOT silenced: the
 * a feature that is enabled yet answers 403 is tracked from exactly these events, so they must stay countable and
 * keep naming their operation.
 */
const DENIAL_KINDS: ReadonlySet<ApolloSentryKind> = new Set(['mutation_denied', 'query_denied'])

const QUERY_KINDS: ReadonlySet<ApolloSentryKind> = new Set(['query_denied', 'query_failure'])

/**
 * Maps a caller-supplied failure kind to its denial counterpart. `mutation_timeout` has no counterpart — a client-side
 * timeout is never a denial, the mutation may not even have reached the server — so it is left unmapped and passes
 * through `resolveKind` untouched regardless of `cause`.
 */
const DENIAL_KIND_BY_FAILURE_KIND: Partial<Record<ApolloSentryKind, ApolloSentryKind>> = {
  mutation_failure: 'mutation_denied',
  query_failure: 'query_denied',
}

/**
 * Upgrades a caller-supplied `mutation_failure` / `query_failure` to its `_denied` counterpart when `cause` is a real
 * 403 authorization denial (`isForbiddenError`).
 * Centralizing this here — rather than at each caller — is what keeps a new call site from reimplementing the same
 * `cause`-inspecting ternary and drifting from it.
 */
function resolveKind(kind: ApolloSentryKind, cause: unknown): ApolloSentryKind {
  if (isForbiddenError(cause)) return DENIAL_KIND_BY_FAILURE_KIND[kind] ?? kind
  return kind
}

/**
 * Tracks Errors whose Sentry disposition is owned by the Apollo layer, mapping each to its Sentry event id (empty string when the capture was
 * dedupe-suppressed, so map *membership* still signals "already handled"). The query wrappers (`useQuery`) capture with full context (operation
 * tag) then throw the same Error to render an error page; the error boundaries consult
 * `isApolloSentryReported` and skip their own `captureException`, so exactly one Sentry event fires — and read `getApolloSentryEventId` to keep the
 * ErrorPage support-link affordance. A WeakMap (not a property on the Error) avoids polluting the Error's enumerable shape and is GC-friendly.
 *
 * Limitation — identity is per-runtime. An error thrown during SSR is serialized and the client error boundary receives a RECONSTRUCTED Error (generic
 * message + digest in production), absent from this map, so the boundary may re-capture it. Accepted: in production the reconstructed message carries no
 * PII (Next.js strips it), and a host's server/edge `beforeSend` scrub covers the wrapper's own server-side capture regardless.
 */
const reportedEventIds = new WeakMap<object, string>()

function markApolloSentryReported(error: object, eventId = ''): void {
  reportedEventIds.set(error, eventId)
}

export function isApolloSentryReported(error: unknown): boolean {
  return typeof error === 'object' && error !== null && reportedEventIds.has(error)
}

/**
 * Tracks Errors this helper built for an authorization denial, so an error boundary can render the denied page instead of
 * the crash page. A separate WeakSet rather than a read of `Error.cause`: same mechanism and the same per-runtime
 * limitation as `reportedEventIds` above — a reconstructed SSR error is absent from both, and falls back to the
 * crash page rather than mislabelling a real failure as a denial.
 */
const deniedErrors = new WeakSet<object>()

/** True when this Error was built for a 403 denial — the signal an error boundary branches on. */
export function isApolloDenied(error: unknown): boolean {
  return typeof error === 'object' && error !== null && deniedErrors.has(error)
}

/**
 * Tracks Errors this helper built for a query failure it recognized as a navigation transient (an abort, a store reset or a cut-off fetch) and therefore
 * did not send to Sentry. Same mechanism and per-runtime limitation as `deniedErrors`.
 */
const navigationTransientErrors = new WeakSet<object>()

/** True when this Error was built for a navigation transient on a query kind, so its Sentry event was skipped; says nothing about feedback owed to the user. */
export function isApolloNavigationTransient(error: unknown): boolean {
  return typeof error === 'object' && error !== null && navigationTransientErrors.has(error)
}

/**
 * True when this Error was built for a suppressed query transient that is also nothing to tell the user: an abort or a store reset. The Fetch spec rejects a
 * network failure with a `TypeError` on every engine, so that one is unreported yet still a failure the user can act on, and its caller keeps its
 * failure toast. A caller skips its toast on this, never on `isApolloNavigationTransient`.
 */
export function isApolloQueryAbandoned(error: unknown): boolean {
  return (
    isApolloNavigationTransient(error) &&
    error instanceof Error &&
    !(error.cause instanceof TypeError)
  )
}

/**
 * The Sentry event id captured for an Apollo-reported error, or `undefined` when unknown (not reported, or the capture was dedupe-suppressed). Lets the
 * error boundary reuse the wrapper's event id for the ErrorPage support link instead of capturing a second, redundant event.
 */
export function getApolloSentryEventId(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined
  const eventId = reportedEventIds.get(error)
  return eventId ? eventId : undefined
}

export interface CaptureApolloErrorOptions {
  /** Resolved, user-facing error message. Becomes the Sentry exception `.message` (issue title) AND `extra.message` — a single string. */
  message: string
  /**
   * The failure-kind the caller observed, BEFORE denial classification. `captureApolloError` inspects `cause` itself
   * (`isForbiddenError`) and upgrades `mutation_failure`/`query_failure` to `mutation_denied`/`query_denied` when it is
   * a genuine 403 — callers never compute that upgrade themselves, so a new call site can't drift from it.
   */
  kind: ApolloSentryKind
  /** Human-readable operation name (with the `'unknown operation'` fallback applied by the caller). The value of the `mutation` / `query` tag. */
  operationName: string
  /** Raw `findQueryName` result used only for the dedupe key; `null` (anonymous operation) is never deduped — two distinct anonymous documents must
   * not collide. */
  operationKey: string | null
  /** Original Apollo/network error, preserved on `Error.cause` for Sentry's exception chain. `undefined` constructs the Error with no cause. */
  cause?: unknown
  /**
   * Sentry severity for a failure kind that would otherwise keep the default `error`. A denial kind is always `warning`, so this changes nothing
   * for one. Omitted keeps the default.
   */
  level?: 'warning'
}

/**
 * The single chokepoint for Apollo client-side Sentry capture, shared by the mutation path (capture-and-return) and every query path (capture-and-throw, or
 * capture-and-handle). Routing all of them through this helper keeps the paths from drifting apart.
 *
 * - **Unified message:** the captured exception's `.message` (= Sentry issue title) and `extra.message` are the same user-facing
 *   `message`; per-operation / per-kind grouping is exposed via `tags.kind` and `tags.{mutation,query}` (Sentry filter facets). The original cause, when
 *   present, is preserved on `Error.cause` so Sentry's `linkedErrorsIntegration` still chains the underlying Apollo error.
 * - **Dedupe:** identical `operationName:message` captures are suppressed within the `shouldCaptureMutationError` window so rapid retries /
 *   render loops emit a single event. Anonymous operations (`operationKey === null`) are never deduped.
 * - **Marker:** the returned Error is ALWAYS marked reported (even when the capture is dedupe-suppressed) so a throwing caller can `throw` it and the
 *   error boundary will not emit an untagged, unscrubbed duplicate.
 * - **Navigation transients:** a query kind whose `cause` is an `isApolloNavigationError` is not captured, and is marked via `isApolloNavigationTransient`.
 *   The decision lives here, beside the 403 upgrade, so no capture site re-derives it; `useQuery` reads the same predicate only to decide its throw.
 *   Mutation kinds are never gated: an aborted write is indeterminate, not noise.
 *
 * Note: this helper deliberately does NOT skip `CombinedGraphQLErrors`. That skip (the server's user-visible validation path is noise on the
 * mutation side and already captured server-side) is caller-specific and stays with the mutation caller; the query path captures all throws on purpose,
 * because a query reaching an error boundary is a real "page failed to render" event worth tracking.
 */
export function captureApolloError(options: CaptureApolloErrorOptions): Error {
  const { message, operationName, operationKey, cause } = options
  const kind = resolveKind(options.kind, cause)
  const target = cause !== undefined ? new Error(message, { cause }) : new Error(message)
  // Mark first (empty id) so even a dedupe-suppressed capture flags the Error as Apollo-owned and the error boundary defers.
  markApolloSentryReported(target)
  if (DENIAL_KINDS.has(kind)) deniedErrors.add(target)

  // Before the dedupe check: a suppressed transient must not consume the slot a real failure of the same operation and message needs.
  if (QUERY_KINDS.has(kind) && isErrorLike(cause) && isApolloNavigationError(cause)) {
    navigationTransientErrors.add(target)
    return target
  }

  const shouldCapture =
    operationKey === null || shouldCaptureMutationError(`${operationKey}:${message}`)
  if (shouldCapture) {
    const tagField = QUERY_KINDS.has(kind) ? 'query' : 'mutation'
    // A document-validation rejection substitutes STALE_DOCUMENT_MESSAGE as both the issue title and `extra.message`
    // (the unified message), so the schema symbol that actually named the skew — "Field 'price' doesn't exist on type 'Widget'" — survives only here,
    // not in the title. It's also on `Error.cause` via
    // linkedErrorsIntegration, but that means opening the chained exception on every event to find it.
    const extra: Record<string, string> = isDocumentValidationError(cause)
      ? { message, rawMessage: resolveApolloErrorDetail(cause) }
      : { message }
    // A denial passes `level: 'warning'` explicitly; the failure kinds omit it and keep Sentry's default (`error`) unless the caller asked for
    // `warning`. A scrubbing `beforeSend` must pass `level` through untouched for the severity to survive.
    const level = DENIAL_KINDS.has(kind) ? 'warning' : options.level
    const eventId = Sentry.captureException(target, {
      extra,
      ...(level ? { level } : {}),
      tags: { kind, [tagField]: operationName },
    })
    if (eventId) markApolloSentryReported(target, eventId)
  }

  return target
}
