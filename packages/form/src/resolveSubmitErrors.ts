import { FORM_ERROR, type FormApi, type SubmissionErrors, setIn } from 'final-form'

/**
 * The part of a failed mutation result this helper needs.
 */
export interface FieldAttributedFailure {
  error: string
  fieldErrors?: Record<string, string>
  rowError?: { rowIndex: number; field?: string; message: string }
}

/**
 * Turns a mutation failure into the value a final-form `onSubmit` should return, binding `fieldErrors` onto only
 * the keys this form actually registers a field for — `fieldErrors` names come from the server's key attribution
 * (snake_case rule names, camelCase argument names, or a name this form never rendered at all),
 * so a raw `result.fieldErrors ?? { [FORM_ERROR]: result.error }` either binds a key final-form can't resolve
 * (silently dropping the message) or, once any key is present, discards `result.error` outright even though it
 * still carries the rejection's full context. A key that doesn't match a registered field falls back to
 * `FORM_ERROR` instead, so the dialog banner still shows it — quoted field name intact.
 */
export function resolveSubmitErrors(
  result: FieldAttributedFailure,
  form: Pick<FormApi, 'getRegisteredFields'>,
): SubmissionErrors {
  const registered = new Set(form.getRegisteredFields())
  let bound: Record<string, unknown> = {}
  const boundPaths: string[][] = []
  let dropped = false

  for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
    const path = toSegments(field)
    // A name that sits above or below one already bound cannot share its nested shape: `setIn` would overwrite the nested errors or throw writing through a
    // string. It stays unbound, so the banner carries the message.
    if (registered.has(field) && !boundPaths.some((other) => overlaps(other, path))) {
      // final-form reads submit errors by path, so a registered `rows[1].owner` only binds from the nested shape.
      bound = setIn(bound, field, message) as Record<string, unknown>
      boundPaths.push(path)
    } else {
      dropped = true
    }
  }

  if (dropped || Object.keys(bound).length === 0) {
    bound[FORM_ERROR] = result.error
  }

  return bound
}

const toSegments = (name: string) => name.replace(/\[(\d+)\]/g, '.$1').split('.')

const overlaps = (a: string[], b: string[]) => {
  const shared = Math.min(a.length, b.length)
  return a.slice(0, shared).every((segment, i) => segment === b[i])
}

/**
 * Like `resolveSubmitErrors` for a form whose rows live under the array field `rowsName`: a failure carrying `rowError` binds to
 * `${rowsName}[rowIndex].${field}` when that field is registered, and otherwise (no `field`, or a row input this form does not render) falls back to
 * `FORM_ERROR` with `result.error`. The row's `field` is never looked up as a top-level field. Any `result.fieldErrors` beside the row error bind as they do in
 * `resolveSubmitErrors`.
 */
export function resolveRowSubmitErrors(
  result: FieldAttributedFailure,
  form: Pick<FormApi, 'getRegisteredFields'>,
  rowsName: string,
): SubmissionErrors {
  const { rowError } = result
  if (!rowError) {
    return resolveSubmitErrors(result, form)
  }
  const rowFieldError = rowError.field
    ? { [`${rowsName}[${rowError.rowIndex}].${rowError.field}`]: rowError.message }
    : undefined
  return resolveSubmitErrors(
    { error: result.error, fieldErrors: { ...rowFieldError, ...result.fieldErrors } },
    form,
  )
}
