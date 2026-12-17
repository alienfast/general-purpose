/** A struggling backend as a mock: HTTP 503 with no `data` key. */
import { type OperationVariables, ServerError, type TypedDocumentNode } from '@apollo/client'
import type { MockLink } from '@apollo/client/testing'

export interface MockServiceUnavailableOptions<TVariables extends OperationVariables> {
  /** The variables to answer; omitted, every send of the query is answered. */
  variables?: TVariables
  /** How many sends this answers before MockLink stops matching it. */
  maxUsageCount?: number
}

/**
 * The 503 a struggling backend answers with. It has to stay a `ServerError` — a `'Failed to fetch'` network error reads as navigation-transient to the
 * `useQuery` wrapper, which neither captures nor throws it, so a story built on one would never exercise the failure path it claims to.
 */
export function serviceUnavailableError(): ServerError {
  const bodyText = 'Service Unavailable'
  return new ServerError('Response not successful: Received status code 503', {
    bodyText,
    response: new Response(bodyText, { status: 503 }),
  })
}

/** Answers sends of `query` with a 503. */
export function mockServiceUnavailable<TData, TVariables extends OperationVariables>(
  query: TypedDocumentNode<TData, TVariables>,
  {
    maxUsageCount = Number.POSITIVE_INFINITY,
    variables,
  }: MockServiceUnavailableOptions<TVariables> = {},
): MockLink.MockedResponse<TData> {
  return {
    error: serviceUnavailableError(),
    maxUsageCount,
    request: { query, variables: variables ?? (() => true) },
  }
}
