/**
 * The server's authorization denial as a mock: HTTP 403, no `data` key, a real `ServerError` carrying the denial body. The body is built from
 * `AUTHORIZATION_DENIED_MESSAGE`, so a story's 403 always matches what `isForbiddenError` checks rather than a hand-copied string that can drift.
 */
import { type OperationVariables, ServerError, type TypedDocumentNode } from '@apollo/client'
import type { MockLink } from '@apollo/client/testing'
import { AUTHORIZATION_DENIED_MESSAGE } from '../apollo/isForbiddenError.ts'

export interface MockForbiddenOptions<TVariables extends OperationVariables> {
  /** The variables to answer; omitted, every send of the query is answered. */
  variables?: TVariables
}

/** Answers sends of `query` with the 403 denial. */
export function mockForbidden<TData, TVariables extends OperationVariables>(
  query: TypedDocumentNode<TData, TVariables>,
  { variables }: MockForbiddenOptions<TVariables> = {},
): MockLink.MockedResponse<TData>[] {
  const deniedBody = `{"errors":[{"message":"${AUTHORIZATION_DENIED_MESSAGE}"}]}`
  return [
    {
      error: new ServerError('Response not successful: Received status code 403', {
        bodyText: deniedBody,
        response: new Response(deniedBody, { status: 403 }),
      }),
      maxUsageCount: Number.POSITIVE_INFINITY,
      request: { query, variables: variables ?? (() => true) },
    },
  ]
}
