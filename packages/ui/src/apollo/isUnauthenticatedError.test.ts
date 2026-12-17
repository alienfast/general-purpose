import { CombinedGraphQLErrors, ServerError } from '@apollo/client'
import { describe, expect, it } from 'vitest'

import { isUnauthenticatedError } from './isUnauthenticatedError.ts'

function makeServerError(statusCode: number): ServerError {
  const bodyText = '{"errors":[{"message":"Unauthorized"}]}'
  return new ServerError(`Response not successful: Received status code ${statusCode}`, {
    bodyText,
    response: new Response(bodyText, { status: statusCode }),
  })
}

describe('isUnauthenticatedError', () => {
  it('returns true for a 401 ServerError', () => {
    expect(isUnauthenticatedError(makeServerError(401))).toBe(true)
  })

  it('returns false for a 403 ServerError — a denied resource, not a dead session', () => {
    expect(isUnauthenticatedError(makeServerError(403))).toBe(false)
  })

  it('returns false for a 500 ServerError', () => {
    expect(isUnauthenticatedError(makeServerError(500))).toBe(false)
  })

  it('returns false for a GraphQL-level error', () => {
    expect(
      isUnauthenticatedError(new CombinedGraphQLErrors({ errors: [{ message: 'Unauthorized' }] })),
    ).toBe(false)
  })

  it('returns false for a look-alike carrying statusCode but no ServerError brand', () => {
    expect(isUnauthenticatedError(Object.assign(new Error('boom'), { statusCode: 401 }))).toBe(
      false,
    )
  })

  it('returns false for undefined', () => {
    expect(isUnauthenticatedError(undefined)).toBe(false)
  })
})
