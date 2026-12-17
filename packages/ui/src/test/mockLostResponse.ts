/**
 * A response that never arrived as a mock: a plain transport failure with no `data` key. Its outcome is indeterminate, since the write may
 * have applied. It answers once by default, so a retry reaches whatever mock follows it.
 */
import type { OperationVariables, TypedDocumentNode } from '@apollo/client'
import type { MockLink } from '@apollo/client/testing'

/** Loses the response to the first `maxUsageCount` sends of `query`, whatever their variables. */
export function mockLostResponse<TData, TVariables extends OperationVariables>(
  query: TypedDocumentNode<TData, TVariables>,
  maxUsageCount = 1,
): MockLink.MockedResponse<TData> {
  return {
    error: new Error('Failed to fetch'),
    maxUsageCount,
    request: { query, variables: () => true },
  }
}
