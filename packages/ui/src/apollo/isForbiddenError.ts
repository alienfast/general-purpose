import { ServerError } from '@apollo/client'

/**
 * The fixed text a server sends with a 403 when its authorization gate denies a signed-in caller. `isForbiddenError` matches it verbatim, so a server
 * integrating with this library must send exactly this message, and a wording change on either side silently defeats the match.
 */
export const AUTHORIZATION_DENIED_MESSAGE = 'You are not authorized to perform this action.'

/** A server's inline `Not authorized` refusal text; a 200 GraphQL error, so `denied` is not set. */
export const NOT_AUTHORIZED_MESSAGE = 'Not authorized'

/**
 * True when the transport failed with HTTP 403 from the server's own authorization gate — a signed-in caller denied this
 * resource. Status code alone cannot discriminate this from other 403s: a CSRF-header check can render the identical
 * `{ errors: [{ message }] }` envelope with the same status for a merely missing header, and Apollo throws
 * `ServerError` with `statusCode === 403` for ANY non-2xx response before parsing — so a proxy or CDN challenge
 * page reaches here too, as unparseable HTML in `bodyText`. Matching the denial's own fixed message tells these apart:
 * a CSRF or infrastructure 403 falls through to false (generic failure, error-level) rather than being reported as a
 * low-severity denial — which matters because a proxy that starts stripping the CSRF header turns EVERY GraphQL
 * request into a 403, and that outage must still be reported. 401 and 403 share this same JSON shape and carry no GraphQL
 * `extensions`, so nothing here distinguishes a denial from a dead session — `isUnauthenticatedError` owns the 401 case.
 *
 * A server may deliberately answer a denied and a missing resource alike so a probe cannot enumerate ids, so callers must never treat this as proof
 * the resource exists, in copy or in behavior.
 */
export function isForbiddenError(error: unknown): boolean {
  if (!ServerError.is(error) || error.statusCode !== 403) return false

  let body: unknown
  try {
    body = JSON.parse(error.bodyText)
  } catch {
    return false
  }
  if (
    body === null ||
    typeof body !== 'object' ||
    !Array.isArray((body as { errors?: unknown }).errors)
  ) {
    return false
  }
  return (body as { errors: unknown[] }).errors.some(
    (e) =>
      e !== null &&
      typeof e === 'object' &&
      (e as { message?: unknown }).message === AUTHORIZATION_DENIED_MESSAGE,
  )
}
