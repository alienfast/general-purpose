import { CombinedGraphQLErrors } from '@apollo/client'

/**
 * True when `cause` is a GraphQL-level error returned in a 200 response, the shape Apollo produces for a server's `errors[]` array.
 *
 * These are the server's intentional, user-visible error path (validation and business-rule refusals), and a server that reports its own unexpected
 * errors has already captured the genuine failures, so a mutation caller can skip them to avoid duplicate alert noise.
 *
 * Network/transport failures and the null-data silent-rollback path are NOT CombinedGraphQLErrors, so they remain Sentry-captured.
 *
 * The exemption is not total: a document-validation rejection also arrives as CombinedGraphQLErrors but has no server-side capture to duplicate,
 * so it should be captured anyway — see `isDocumentValidationError`.
 */
export function isGraphQLResponseError(cause: unknown): boolean {
  return CombinedGraphQLErrors.is(cause)
}
