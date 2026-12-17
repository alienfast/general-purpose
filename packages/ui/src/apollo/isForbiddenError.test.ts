import { CombinedGraphQLErrors, ServerError } from '@apollo/client'
import { describe, expect, it } from 'vitest'

import { isForbiddenError } from './isForbiddenError.ts'

function makeServerError(statusCode: number, bodyText: string): ServerError {
  return new ServerError(`Response not successful: Received status code ${statusCode}`, {
    bodyText,
    response: new Response(bodyText, { status: statusCode }),
  })
}

const DENIAL_BODY = '{"errors":[{"message":"You are not authorized to perform this action."}]}'

describe('isForbiddenError', () => {
  it('returns true for an authorization-denial 403', () => {
    expect(isForbiddenError(makeServerError(403, DENIAL_BODY))).toBe(true)
  })

  it('returns false for the CSRF missing-header 403 — same status and envelope, different message', () => {
    const csrfBody = '{"errors":[{"message":"Forbidden: missing required header"}]}'
    expect(isForbiddenError(makeServerError(403, csrfBody))).toBe(false)
  })

  it('returns false for an infrastructure 403 whose body is unparseable HTML', () => {
    const html = '<html><body>Access denied</body></html>'
    expect(isForbiddenError(makeServerError(403, html))).toBe(false)
  })

  it('returns false for a 403 with an empty body', () => {
    expect(isForbiddenError(makeServerError(403, ''))).toBe(false)
  })

  it('returns false for a 403 whose JSON body carries no errors array', () => {
    expect(isForbiddenError(makeServerError(403, '{"data":null}'))).toBe(false)
  })

  it('returns false for a 401 ServerError — a dead session, not a denial', () => {
    expect(isForbiddenError(makeServerError(401, DENIAL_BODY))).toBe(false)
  })

  it('returns false for a 500 ServerError', () => {
    expect(isForbiddenError(makeServerError(500, DENIAL_BODY))).toBe(false)
  })

  it('returns false for a GraphQL-level error', () => {
    expect(
      isForbiddenError(new CombinedGraphQLErrors({ errors: [{ message: 'Unauthorized' }] })),
    ).toBe(false)
  })

  it('returns false for a network error carrying no HTTP response at all', () => {
    expect(isForbiddenError(new TypeError('Failed to fetch'))).toBe(false)
  })

  it('returns false for a look-alike carrying statusCode but no ServerError brand', () => {
    expect(isForbiddenError(Object.assign(new Error('boom'), { statusCode: 403 }))).toBe(false)
  })

  it('returns false for undefined', () => {
    expect(isForbiddenError(undefined)).toBe(false)
  })
})
