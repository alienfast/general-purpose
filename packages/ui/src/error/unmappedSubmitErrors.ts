import { FORM_ERROR } from 'final-form'

/**
 * The submit errors no rendered input shows. A leaf whose path is a registered field already renders on that input (`useControl` reads `meta.submitError`), so
 * only a leaf naming a field this form does not render is left for the banner. A nested error (`{ rows: [undefined, { name: '…' }] }`) is walked to its
 * leaves, each addressed by the path final-form registers (`rows[1].name`), so the banner only ever receives strings. A form-level error is shown alone.
 */
export function unmappedSubmitErrors(
  submitErrors: Record<string, unknown> | undefined,
  registeredFields: readonly string[],
): string[] {
  if (!submitErrors) return []
  const formError = submitErrors[FORM_ERROR]
  if (formError) return [String(formError)]

  const registered = new Set(registeredFields)
  const errors: string[] = []

  const visit = (value: unknown, path: string) => {
    if (value === null || value === undefined) return
    if (Array.isArray(value)) {
      for (const [i, item] of value.entries()) visit(item, `${path}[${i}]`)
    } else if (typeof value === 'object') {
      for (const [key, nested] of Object.entries(value)) visit(nested, `${path}.${key}`)
    } else if (!registered.has(path)) {
      errors.push(String(value))
    }
  }

  for (const [key, value] of Object.entries(submitErrors)) {
    if (key !== FORM_ERROR) visit(value, key)
  }
  return errors
}
