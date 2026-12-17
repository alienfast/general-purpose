/**
 * The test body shared by every custom string validator that skips re-checking a value the form was loaded with: the empty guard, the
 * yup-context guard and the `initialValue` short-circuit, then the validator's own predicate. The guards and the short-circuit return
 * synchronously; only the predicate's result decides whether the test is async.
 *
 * The short-circuit holds only while the siblings the predicate names (`siblingKeys`) are also unchanged since load: a stored value is
 * known-valid under the siblings it was stored with, not under whatever they have become. A sibling the predicate does not name never
 * withdraws it.
 *
 * `email` carries a single-arm variant of the short-circuit with different behavior and deliberately does not use this.
 */

import type { AnySchema, TestContext } from 'yup'

import { Validators } from './base/Validators.ts'

export type InitialValuePredicate<TResult extends boolean | Promise<boolean>> = (
  schema: AnySchema,
  value: any,
  parent: any,
  context: any,
) => TResult

// No initialParent (a validate outside createFieldValidator) counts a populated sibling as changed: re-checking is the safe direction.
function siblingsUnchanged(test: TestContext, context: object, siblingKeys: string[]): boolean {
  const { initialParent } = context as { initialParent?: unknown }
  return (
    Validators.dependencySignature(test.parent, siblingKeys) ===
    Validators.dependencySignature(initialParent, siblingKeys)
  )
}

export function initialValueTest<TResult extends boolean | Promise<boolean>>(
  predicate: InitialValuePredicate<TResult>,
  siblingKeys: string[] = [],
) {
  return function (this: TestContext, value: any): true | TResult {
    // Checks the trimmed value, on purpose: a whitespace-only entry is empty.
    if (!value || (value instanceof String && value.length === 0)) {
      return true
    }

    const { context } = this.options
    if (!context) {
      throw new Error('yup context is required with the `initialValue` set.')
    }

    // Assume the initialValue is valid and skip re-checking while unchanged. `value` has been through the factory's .trim() transform
    // (base/yup.ts) and `initialValue` has not, so both arms are needed: `raw` for whitespace already stored, `value` for whitespace
    // typed since load. Either miss re-validates on load, where a stored value the client rejects blocks an edit to an unrelated
    // field.
    const raw = typeof this.originalValue === 'string' ? this.originalValue : value
    // yup types `options.context` as `{}`; Validators.ts is what puts `initialValue` on it.
    const initial = (context as { initialValue?: unknown }).initialValue
    if ((raw === initial || value === initial) && siblingsUnchanged(this, context, siblingKeys)) {
      return true
    }

    return predicate(this.schema, value, this.parent, context)
  }
}
