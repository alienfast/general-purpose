import type { FieldValidator } from 'final-form'
import type { UseFieldConfig } from 'react-final-form'

import type { UseValidatorInternals } from './useValidator.tsx'

/**
 * A field's verdict on its own entry, for state that lives outside form state: a date field's half-erased sections hold no value for a
 * validator to read.
 */
export interface FieldEntryCheck {
  /** Runs at the start of every submit, before final-form's sync-error check; may call `mutators.revalidateEntry()` so that check sees the verdict. */
  beforeSubmit: () => void
  /** The error to show while the entry is unacceptable, else undefined. Synchronous, so a submit it blocks is blocked in the same tick. */
  error: () => string | undefined
}

// One function rather than a second registered validator: final-form keeps one error slot per field, and the async schema result would overwrite a sync one.
const withEntryCheck =
  <FieldValue>(
    validate: FieldValidator<FieldValue> | undefined,
    error: FieldEntryCheck['error'],
  ): FieldValidator<FieldValue> =>
  (value, allValues, meta) =>
    error() ?? validate?.(value, allValues, meta)

export const pickUseFieldConfig = <FieldValue, P extends UseFieldConfig = UseFieldConfig>(
  props: P,
  validation?: UseValidatorInternals<FieldValue>,
  entryCheck?: FieldEntryCheck,
): UseFieldConfig => {
  const {
    afterSubmit,
    allowNull,
    beforeSubmit,
    data,
    defaultValue,
    format,
    formatOnBlur,
    initialValue,
    isEqual,
    multiple,
    parse,
    subscription,
    type,
    validate,
    validateFields,
    value,
    // ...rest
  } = props

  // user overridable defaults
  const baseValidate = validate || (validation ? validation.validate : undefined) // default with validate from useValidator()

  const picked: UseFieldConfig = {
    afterSubmit,
    allowNull,
    beforeSubmit: entryCheck
      ? () => {
          entryCheck.beforeSubmit()
          return beforeSubmit?.()
        }
      : beforeSubmit,
    data,
    defaultValue,
    format,
    formatOnBlur,
    initialValue,
    isEqual,
    multiple,
    parse,
    subscription,
    type,

    validate: entryCheck ? withEntryCheck(baseValidate, entryCheck.error) : baseValidate,
    // Default empty so a change does not re-validate the whole form; a field some sibling declared a dependency on
    // supplies that sibling here instead, which is the only way its cross-field rule ever gets run.
    validateFields: validateFields ?? validation?.validateFields ?? [],
    value,
  }

  return picked
}
