import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { GraphQLError } from 'graphql'
import { describe, expect, it } from 'vitest'
import { resolveApolloFieldErrors } from '../resolveApolloErrorMessage.ts'

const withExtensions = (message: string, extensions: Record<string, unknown>) =>
  new CombinedGraphQLErrors({ errors: [new GraphQLError(message, { extensions })] })

describe('resolveApolloFieldErrors', () => {
  it('returns undefined for a non-GraphQL error', () => {
    expect(resolveApolloFieldErrors(new Error('Network error'))).toBeUndefined()
    expect(resolveApolloFieldErrors(null)).toBeUndefined()
    expect(resolveApolloFieldErrors(undefined)).toBeUndefined()
  })

  it('returns undefined when no error carries attribution, so the caller falls back to a form-level error', () => {
    const error = new CombinedGraphQLErrors({
      errors: [new GraphQLError('There was an issue with your request')],
    })
    expect(resolveApolloFieldErrors(error)).toBeUndefined()
  })

  it('reads the field and its bare message out of extensions', () => {
    const error = withExtensions('"email" must be a valid email', {
      field: 'email',
      fieldMessage: 'must be a valid email',
    })
    expect(resolveApolloFieldErrors(error)).toEqual({ email: 'must be a valid email' })
  })

  // The server sends the bare text separately precisely so the field renders it without the `"email"` prefix that the
  // top-level message carries for single-string consumers; taking `message` here would put that prefix under the input.
  it('uses fieldMessage rather than the prefixed top-level message', () => {
    const error = withExtensions('"email" must be a valid email', {
      field: 'email',
      fieldMessage: 'must be a valid email',
    })
    expect(resolveApolloFieldErrors(error)?.email).not.toContain('"email"')
  })

  it('ignores an entry missing either half, rather than emitting a partial one', () => {
    expect(resolveApolloFieldErrors(withExtensions('x', { field: 'email' }))).toBeUndefined()
    expect(
      resolveApolloFieldErrors(withExtensions('x', { fieldMessage: 'must be a valid email' })),
    ).toBeUndefined()
    expect(
      resolveApolloFieldErrors(withExtensions('x', { field: '', fieldMessage: 'm' })),
    ).toBeUndefined()
    expect(
      resolveApolloFieldErrors(withExtensions('x', { field: 42, fieldMessage: 'm' })),
    ).toBeUndefined()
  })

  it('keeps the first message when two errors name the same field', () => {
    const error = new CombinedGraphQLErrors({
      errors: [
        new GraphQLError('a', { extensions: { field: 'email', fieldMessage: 'first' } }),
        new GraphQLError('b', { extensions: { field: 'email', fieldMessage: 'second' } }),
      ],
    })
    expect(resolveApolloFieldErrors(error)).toEqual({ email: 'first' })
  })

  it('collects distinct fields', () => {
    const error = new CombinedGraphQLErrors({
      errors: [
        new GraphQLError('a', {
          extensions: { field: 'email', fieldMessage: 'must be a valid email' },
        }),
        new GraphQLError('b', { extensions: { field: 'first_name', fieldMessage: 'is missing' } }),
      ],
    })
    expect(resolveApolloFieldErrors(error)).toEqual({
      email: 'must be a valid email',
      first_name: 'is missing',
    })
  })
})
