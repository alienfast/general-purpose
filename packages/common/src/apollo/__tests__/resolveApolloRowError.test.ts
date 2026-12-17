import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { GraphQLError } from 'graphql'
import { describe, expect, it } from 'vitest'
import { resolveApolloFieldErrors, resolveApolloRowError } from '../resolveApolloErrorMessage.ts'

const REFUSED = 'The member is not on this project'

const withExtensions = (extensions: Record<string, unknown>) =>
  new CombinedGraphQLErrors({ errors: [new GraphQLError(REFUSED, { extensions })] })

describe('resolveApolloRowError', () => {
  it('returns undefined for a non-GraphQL error', () => {
    expect(resolveApolloRowError(new Error('Network error'))).toBeUndefined()
    expect(resolveApolloRowError(null)).toBeUndefined()
    expect(resolveApolloRowError(undefined)).toBeUndefined()
  })

  it('returns undefined for a refusal that names no row', () => {
    expect(
      resolveApolloRowError(withExtensions({ field: 'amount', fieldMessage: 'bad' })),
    ).toBeUndefined()
    expect(
      resolveApolloRowError(new CombinedGraphQLErrors({ errors: [new GraphQLError(REFUSED)] })),
    ).toBeUndefined()
  })

  it('reads the row, its input name and the field message', () => {
    expect(
      resolveApolloRowError(
        withExtensions({ field: 'member', fieldMessage: 'is not on this project', rowIndex: 2 }),
      ),
    ).toEqual({ field: 'member', message: 'is not on this project', rowIndex: 2 })
  })

  it('accepts index zero', () => {
    expect(resolveApolloRowError(withExtensions({ rowIndex: 0 }))).toEqual({
      message: REFUSED,
      rowIndex: 0,
    })
  })

  it('names no field when the refusal is about something the row has no input for', () => {
    expect(resolveApolloRowError(withExtensions({ rowIndex: 3 }))).toEqual({
      message: REFUSED,
      rowIndex: 3,
    })
  })

  it('names no field when the field arrives without a message, or the message without a field', () => {
    expect(resolveApolloRowError(withExtensions({ field: 'from', rowIndex: 1 }))).toEqual({
      message: REFUSED,
      rowIndex: 1,
    })
    expect(resolveApolloRowError(withExtensions({ fieldMessage: 'bad', rowIndex: 1 }))).toEqual({
      message: REFUSED,
      rowIndex: 1,
    })
    expect(
      resolveApolloRowError(withExtensions({ field: '', fieldMessage: 'bad', rowIndex: 1 })),
    ).toEqual({ message: REFUSED, rowIndex: 1 })
  })

  it('ignores a row index that is not a non-negative integer', () => {
    for (const rowIndex of [-1, 1.5, '1', null, Number.NaN, Number.POSITIVE_INFINITY, {}]) {
      expect(resolveApolloRowError(withExtensions({ rowIndex }))).toBeUndefined()
    }
  })

  it('takes the first error carrying a valid index', () => {
    const error = new CombinedGraphQLErrors({
      errors: [
        new GraphQLError('other', { extensions: { rowIndex: -1 } }),
        new GraphQLError('first', { extensions: { rowIndex: 4 } }),
        new GraphQLError('second', { extensions: { rowIndex: 5 } }),
      ],
    })
    expect(resolveApolloRowError(error)).toEqual({ message: 'first', rowIndex: 4 })
  })
})

describe('resolveApolloFieldErrors beside a row-scoped refusal', () => {
  // The row's `field` names one of that row's inputs; a same-named top-level field must not receive its message.
  it('leaves a row-scoped field out', () => {
    expect(
      resolveApolloFieldErrors(
        withExtensions({ field: 'amount', fieldMessage: 'must be positive', rowIndex: 1 }),
      ),
    ).toBeUndefined()
  })

  it('leaves it out even when the index is malformed, so the message reaches the form banner instead of a top-level field', () => {
    expect(
      resolveApolloFieldErrors(
        withExtensions({ field: 'amount', fieldMessage: 'must be positive', rowIndex: -1 }),
      ),
    ).toBeUndefined()
  })

  it('keeps a top-level field from a sibling error in the same response', () => {
    const error = new CombinedGraphQLErrors({
      errors: [
        new GraphQLError('row', {
          extensions: { field: 'amount', fieldMessage: 'row message', rowIndex: 0 },
        }),
        new GraphQLError('top', { extensions: { field: 'amount', fieldMessage: 'top message' } }),
      ],
    })
    expect(resolveApolloFieldErrors(error)).toEqual({ amount: 'top message' })
  })
})
