import { ServerError } from '@apollo/client'

/**
 * What a user reads for a mutation the server refused with 401. Never the transport text, which names a status code the user
 * cannot act on.
 */
export const SESSION_EXPIRED_MESSAGE = 'Your session expired. Please try again.'

/**
 * True when the transport failed with HTTP 401 — the server's "no authenticated user" answer, as
 * distinct from 403, which is a signed-in user denied a specific resource. The two responses share a body and a message
 * and carry no GraphQL `extensions`, so the status code is the only discriminator available to the client.
 */
export function isUnauthenticatedError(error: unknown): boolean {
  return ServerError.is(error) && error.statusCode === 401
}
