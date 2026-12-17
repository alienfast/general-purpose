/**
 * A read that never answers, as a mock: a story that needs the waiting state for good, with no hold to release. Typed by the document, so the compiler
 * ties the mock to the operation it parks.
 */
import type { OperationVariables, TypedDocumentNode } from '@apollo/client'
import type { MockLink } from '@apollo/client/testing'

/** Parks every send of `query` whose variables match `variables`; omitted, every send is parked. */
export function mockParkedRead<TData, TVariables extends OperationVariables>(
  query: TypedDocumentNode<TData, TVariables>,
  variables?: TVariables,
): MockLink.MockedResponse<TData> {
  return {
    delay: Number.POSITIVE_INFINITY,
    maxUsageCount: Number.POSITIVE_INFINITY,
    request: { query, variables: variables ?? (() => true) },
  }
}
