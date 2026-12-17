import { CombinedGraphQLErrors } from '@apollo/client'
import { describe, expect, it } from 'vitest'

import { isGraphQLResponseError } from './isGraphQLResponseError.tsx'

describe('isGraphQLResponseError', () => {
  it('returns true for a real CombinedGraphQLErrors instance', () => {
    const instance = new CombinedGraphQLErrors({ errors: [{ message: 'Validation failed' }] })
    expect(isGraphQLResponseError(instance)).toBe(true)
  })

  it('returns false for a plain Error', () => {
    expect(isGraphQLResponseError(new Error('boom'))).toBe(false)
  })

  it('returns false for undefined (the null-data path has no cause)', () => {
    expect(isGraphQLResponseError(undefined)).toBe(false)
  })

  it('returns false for an arbitrary object', () => {
    expect(isGraphQLResponseError({ message: 'x' })).toBe(false)
  })
})
