import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { GraphQLError } from 'graphql'
import { describe, expect, it } from 'vitest'
import {
  APOLLO_NAVIGATION_ERROR_PATTERNS,
  isApolloNavigationError,
} from '../apolloNavigationErrors.ts'
import {
  isDocumentValidationError,
  resolveApolloErrorMessage,
  resolveApolloFieldErrors,
  STALE_DOCUMENT_MESSAGE,
} from '../resolveApolloErrorMessage.ts'

const combined = (message: string, extensions?: Record<string, unknown>) =>
  new CombinedGraphQLErrors({
    errors: [extensions ? new GraphQLError(message, { extensions }) : new GraphQLError(message)],
  })

// The payload shapes graphql-ruby publishes, with neutral names.
const PAYLOADS = {
  argumentNotAccepted: {
    expected: true,
    extensions: {
      argumentName: 'bogus',
      code: 'argumentNotAccepted',
      name: 'widget',
      typeName: 'Field',
    },
    message: "Field 'widget' doesn't accept argument 'bogus'",
  },
  attributedFieldError: {
    expected: false,
    extensions: { field: 'email', fieldMessage: 'must be a valid email' },
    message: '"email" must be a valid email',
  },
  missingRequiredVariableValue: {
    expected: false,
    extensions: {
      problems: [{ explanation: 'Expected value to not be null', path: ['sender', 'name'] }],
      value: null,
    },
    message: 'Variable $sender of type ContactInput! was provided invalid value',
  },
  undefinedField: {
    expected: true,
    extensions: { code: 'undefinedField', fieldName: 'legacyName', typeName: 'Widget' },
    message: "Field 'legacyName' doesn't exist on type 'Widget' (Did you mean `name`?)",
  },
  undefinedType: {
    expected: true,
    extensions: { code: 'undefinedType', typeName: 'Bogus' },
    message: "No such type Bogus, so it can't be a fragment condition",
  },
  undefinedVariableEnumValue: {
    expected: true,
    extensions: {
      problems: [{ explanation: 'Expected "ADMIN" to be one of: OWNER, VIEWER', path: [] }],
      value: 'ADMIN',
    },
    message: 'Variable $role of type AccessRole! was provided invalid value',
  },
  // A stale variable reaching a well-formed document is skew, same as a stale document selection — it just surfaces
  // at runtime, with no `code`, rather than through static validation.
  undefinedVariableField: {
    expected: true,
    extensions: {
      problems: [{ explanation: 'Field is not defined on ContactInput', path: [] }],
      value: { nickname: 'bogus' },
    },
    message: 'Variable $sender of type ContactInput! was provided invalid value',
  },
  // A server-side validation timeout, not schema skew — resubmitting the identical document is the correct retry, so
  // it must fall through to the verbatim message rather than the reload prompt.
  validationTimeout: {
    expected: false,
    extensions: { code: 'validationTimeout' },
    message: 'Timeout on validation of query',
  },
  // A bad variable VALUE reaching a well-formed document is the user's own input — its `explanation` names no
  // undefined field or enum, so it stays verbatim despite carrying no `code`.
  variableCoercion: {
    expected: false,
    extensions: {
      problems: [{ explanation: 'Could not coerce value "not-an-int" to Int', path: [] }],
      value: 'not-an-int',
    },
    message: 'Variable $id of type Int! was provided invalid value',
  },
  variableMismatch: {
    expected: true,
    extensions: {
      argumentName: 'id',
      code: 'variableMismatch',
      errorMessage: 'Type mismatch',
      typeName: 'String!',
      variableName: 'id',
    },
    message: 'Type mismatch on variable $id and argument id (String! / Int!)',
  },
} as const

describe('isDocumentValidationError', () => {
  for (const [name, { extensions, expected, message }] of Object.entries(PAYLOADS)) {
    it(`${expected ? 'classifies' : 'does not classify'} a ${name} payload`, () => {
      expect(isDocumentValidationError(combined(message, extensions))).toBe(expected)
    })
  }

  // graphql-js falls `extensions` back to `Object.create(null)`, so this models an EMPTY bag rather than an absent
  // key.
  it('does not classify a bare ExecutionError, which carries no extensions content', () => {
    expect(isDocumentValidationError(combined('a user-facing message'))).toBe(false)
  })

  // graphql-ruby's parse errors carry `locations` only — no extensions — so they read as ordinary errors here. Nothing
  // a compiled Apollo document can produce: Apollo prints an already-parsed AST, so reaching this needs a mangled
  // request body rather than a stale bundle.
  it('does not classify a parse error, which carries no extensions', () => {
    expect(isDocumentValidationError(combined('Expected NAME, not end of file at [1, 16]'))).toBe(
      false,
    )
  })

  it('does not classify a transport failure, which is not a CombinedGraphQLErrors at all', () => {
    expect(isDocumentValidationError(new Error('Failed to fetch'))).toBe(false)
    expect(isDocumentValidationError(null)).toBe(false)
    expect(isDocumentValidationError(undefined)).toBe(false)
  })

  it('ignores a non-string code, so an unrelated extensions key named code cannot classify by accident', () => {
    expect(isDocumentValidationError(combined('x', { code: 42 }))).toBe(false)
    expect(isDocumentValidationError(combined('x', { code: null }))).toBe(false)
  })

  // Static validation aborts before execution, so a mixed array cannot occur in practice — but one stale selection
  // invalidates the whole document, so the answer must not depend on ordering.
  it('classifies on any member, not every member', () => {
    const error = new CombinedGraphQLErrors({
      errors: [
        new GraphQLError('a user-facing message'),
        new GraphQLError(PAYLOADS.undefinedField.message, {
          extensions: PAYLOADS.undefinedField.extensions,
        }),
      ],
    })
    expect(isDocumentValidationError(error)).toBe(true)
  })
})

describe('resolveApolloErrorMessage', () => {
  it('replaces a document-validation message, which names a schema symbol the user cannot act on', () => {
    const error = combined(PAYLOADS.undefinedField.message, PAYLOADS.undefinedField.extensions)
    expect(resolveApolloErrorMessage(error)).toBe(STALE_DOCUMENT_MESSAGE)
    expect(resolveApolloErrorMessage(error)).not.toContain('legacyName')
  })

  it('leaves the server’s own user-facing messages verbatim', () => {
    expect(resolveApolloErrorMessage(combined('You may not close a locked project.'))).toBe(
      'You may not close a locked project.',
    )
    expect(
      resolveApolloErrorMessage(
        combined(PAYLOADS.attributedFieldError.message, PAYLOADS.attributedFieldError.extensions),
      ),
    ).toBe(PAYLOADS.attributedFieldError.message)
    expect(
      resolveApolloErrorMessage(
        combined(PAYLOADS.variableCoercion.message, PAYLOADS.variableCoercion.extensions),
      ),
    ).toBe(PAYLOADS.variableCoercion.message)
  })

  it('produces a message useQuery will not mistake for a navigation transient', () => {
    // Runs before the predicate assertion below on purpose: the wording matcher is `message.includes(p)`, so
    // containment is the actual invariant, and asserting it per pattern here is what names the offending one on
    // failure — run after the predicate instead, this loop is unreachable, since any pattern STALE_DOCUMENT_MESSAGE
    // contains already makes the predicate assertion below throw first.
    for (const pattern of APOLLO_NAVIGATION_ERROR_PATTERNS) {
      expect(STALE_DOCUMENT_MESSAGE).not.toContain(pattern)
    }
    // The coupling STALE_DOCUMENT_MESSAGE's docblock claims, asserted against the real predicate rather than a copy of
    // the pattern list: a bare Error carrying this message must not classify as transient by wording, or a
    // stale-document failure surfacing through some other path would log-and-swallow the skew instead of reporting it.
    expect(isApolloNavigationError(new Error(STALE_DOCUMENT_MESSAGE))).toBe(false)
  })

  it('attributes no field, so the substituted message reaches the dialog banner rather than an input', () => {
    const error = combined(PAYLOADS.undefinedField.message, PAYLOADS.undefinedField.extensions)
    expect(resolveApolloFieldErrors(error)).toBeUndefined()
  })
})
