import { CombinedGraphQLErrors } from '@apollo/client'

/**
 * Stands in for a document-validation message, which names a schema symbol ("Field 'legacyName' doesn't exist on type 'Widget'") rather than anything the user
 * did. Reloading fixes the transient cause (a tab left open across a deploy) but not a permanent one (stale codegen, a client bug), so the wording must not
 * promise that it will. It must not contain any APOLLO_NAVIGATION_ERROR_PATTERNS substring either: a caller holding only the resolved string matches by
 * wording, and a match there would swallow the error instead of reporting it.
 */
export const STALE_DOCUMENT_MESSAGE =
  'This page is out of date. Reload to update — if that does not help, please contact support.'

// Skew delivered through a variable carries no `extensions.code`, only `value` and `problems`. These match the `problems[].explanation` graphql-ruby publishes for a
// removed input-object field and a removed enum value. A bad scalar ("Could not coerce value ... to Int") and a missing required field ("Expected value to not be
// null") are real user input and must stay unmatched, or a message the user can act on is suppressed.
const UNDEFINED_VARIABLE_FIELD_PATTERN = /^Field is not defined on /
const UNDEFINED_VARIABLE_ENUM_PATTERN = /^Expected .* to be one of: /

function isSkewedVariableProblem(problem: unknown): boolean {
  if (!problem || typeof problem !== 'object') {
    return false
  }
  const { explanation } = problem as { explanation?: unknown }
  if (typeof explanation !== 'string') {
    return false
  }
  return (
    UNDEFINED_VARIABLE_FIELD_PATTERN.test(explanation) ||
    UNDEFINED_VARIABLE_ENUM_PATTERN.test(explanation)
  )
}

/** An error's `extensions` bag, or undefined when it has none — every reader below needs the same non-object guard first. */
function readExtensions(e: unknown): Record<string, unknown> | undefined {
  const extensions = (e as { extensions?: unknown } | null)?.extensions
  if (!extensions || typeof extensions !== 'object') {
    return undefined
  }
  return extensions as Record<string, unknown>
}

/**
 * True when the server rejected the DOCUMENT rather than the request: the loaded bundle selects a field, argument or type the schema no longer has, or supplies a
 * variable naming an input-object field or enum value it no longer has. Never the user's doing: the client and the schema disagree.
 *
 * `extensions.code` is the discriminator for document-level skew, as graphql-ruby stamps it on every static-validation error (`undefinedField`,
 * `argumentNotAccepted`, `undefinedType`, `variableMismatch`). A server that publishes its own errors with a string `code` must not use this predicate as is.
 * `validationTimeout` also carries `code` but is a server-side timeout, for which resubmitting the identical document is the correct retry, so it is excluded.
 *
 * Variable-delivered skew carries no `code`; `isSkewedVariableProblem` above covers it.
 *
 * Any-not-every: one stale selection invalidates the whole document regardless of what else is in the array.
 */
export function isDocumentValidationError(error: unknown): boolean {
  if (!CombinedGraphQLErrors.is(error)) {
    return false
  }
  return error.errors.some((e) => {
    const extensions = readExtensions(e)
    if (!extensions) {
      return false
    }
    const { code, problems } = extensions
    if (typeof code === 'string') {
      return code !== 'validationTimeout'
    }
    return Array.isArray(problems) && problems.some(isSkewedVariableProblem)
  })
}

/**
 * The pre-substitution message `resolveApolloErrorMessage` would otherwise return — the raw, joined error text before
 * the document-validation substitution. Exists so a caller that already substitutes `STALE_DOCUMENT_MESSAGE` for the
 * user can still recover the schema symbol it named, e.g. for a diagnostic side-channel.
 */
export function resolveApolloErrorDetail(error: unknown): string {
  let errors: string[] = []

  if (CombinedGraphQLErrors.is(error)) {
    errors = error.errors.map((e): string => {
      if (e && typeof e === 'object' && 'message' in e && typeof e.message === 'string') {
        return e.message as string
      }
      return String(e)
    })
  }

  if (errors.length < 1) {
    return String(error)
  }
  return errors.join(', ')
}

/**
 *  Providing standard error behavior - render error content
 */
export function resolveApolloErrorMessage(error: unknown): string {
  if (isDocumentValidationError(error)) {
    return STALE_DOCUMENT_MESSAGE
  }

  return resolveApolloErrorDetail(error)
}

/**
 * Field attribution a server published per error as `extensions.field` (the input's name) and `extensions.fieldMessage` (the text to show under it), keyed by field.
 *
 * Returns undefined when no error carries attribution, so a caller can fall back to a form-level error unchanged.
 */
export function resolveApolloFieldErrors(error: unknown): Record<string, string> | undefined {
  if (!CombinedGraphQLErrors.is(error)) {
    return undefined
  }

  const fieldErrors: Record<string, string> = Object.create(null)
  for (const e of error.errors) {
    const extensions = readExtensions(e)
    if (!extensions) {
      continue
    }
    // A row-scoped refusal's `field` names an input of that row, so it must never read as a same-named top-level field, even when its index is malformed.
    if (extensions.rowIndex !== undefined) {
      continue
    }
    const { field, fieldMessage } = extensions
    if (typeof field !== 'string' || field.length < 1) {
      continue
    }
    if (typeof fieldMessage !== 'string' || fieldMessage.length < 1) {
      continue
    }
    // First writer wins, so a later error never silently overwrites the message already attributed to a field.
    if (!Object.hasOwn(fieldErrors, field)) {
      fieldErrors[field] = fieldMessage
    }
  }

  return Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined
}

/**
 * A refusal the server attributed to one row of a multi-row write (`extensions.rowIndex`, zero-based). `field` is that row's own input name and is present only
 * when the refusal is about an input the row has; `message` is what to show there (`fieldMessage`), else the error's own message.
 */
export interface ApolloRowError {
  rowIndex: number
  field?: string
  message: string
}

function isRowIndex(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

/** The first error carrying a valid `extensions.rowIndex` (a non-negative integer); undefined when none does, so a malformed index reads as no attribution. */
export function resolveApolloRowError(error: unknown): ApolloRowError | undefined {
  if (!CombinedGraphQLErrors.is(error)) {
    return undefined
  }

  for (const e of error.errors) {
    const extensions = readExtensions(e)
    if (!extensions || !isRowIndex(extensions.rowIndex)) {
      continue
    }
    const { field, fieldMessage } = extensions
    if (
      typeof field === 'string' &&
      field.length > 0 &&
      typeof fieldMessage === 'string' &&
      fieldMessage.length > 0
    ) {
      return { field, message: fieldMessage, rowIndex: extensions.rowIndex }
    }
    return { message: e.message, rowIndex: extensions.rowIndex }
  }
  return undefined
}
