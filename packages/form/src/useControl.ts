import { useDeferredValue } from 'react'
import { type FieldRenderProps, type UseFieldConfig, useField } from 'react-final-form'
import type { ControlConfig } from './ControlConfig.ts'
import { type OmitControlConfigResult, omitControlConfig } from './omitControlConfig.ts'
import { type FieldEntryCheck, pickUseFieldConfig } from './pickUseFieldConfig.ts'
import { pickUseValidatorConfig } from './pickUseValidatorConfig.ts'
import type { Labels } from './types.ts'
import { type UseResolvedTextsResult, useResolvedTexts } from './useResolvedTexts.tsx'
import { type UseValidatorConfig, type UseValidatorResult, useValidator } from './useValidator.tsx'

// final-form types both meta.error and meta.submitError as `any` — a non-string value here (final-form's ARRAY_ERROR,
// or an object an onSubmit handler returns for a nested shape) would otherwise flow into MUI's string-typed helperText.
const asString = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : undefined

export interface UseControlResult<FieldValue, P extends ControlConfig, T extends HTMLElement>
  extends UseValidatorResult<FieldValue>,
    Omit<UseResolvedTextsResult, 'hint'> {
  // hint is omitted because it is resolved as `helperText` based on error status.
  /**
   * These are provided for debugging purposes, not to be used as results
   */
  config: { useFieldConfig: UseFieldConfig; useValidatorConfig: UseValidatorConfig }
  error: boolean
  helperText: string
  input: FieldRenderProps<FieldValue, T>['input']
  meta: FieldRenderProps<FieldValue, T>['meta']
  other: OmitControlConfigResult<P>
  /**
   * Indicates if validation is pending due to deferred value processing
   */
  isValidationPending: boolean
}

/**
 * Conveniently combines standard usage of #useValidator, #useField, #useResolvedTexts
 *  and common resolutions based on their return values.
 *
 *
 * @param props
 * @returns
 */
export const useControl = <
  FieldValue,
  P extends ControlConfig = ControlConfig,
  T extends HTMLElement = HTMLInputElement,
>(
  props: P,
  options?: {
    /**
     * For a control whose entry can be unacceptable without being a value (a half-erased date); its error is checked ahead of the schema's.
     */
    entryCheck?: FieldEntryCheck
    labelsOverride?: Labels
  },
): UseControlResult<FieldValue, P, T> => {
  const { name } = props
  const useValidatorConfig = pickUseValidatorConfig(props)
  const validation = useValidator<FieldValue>(useValidatorConfig)

  // Defer validation value to prevent blocking UI during rapid input changes
  // This helps with performance during typing in forms with complex validation
  const deferredValidationValue = useDeferredValue(props.value)
  const isValidationPending = props.value !== deferredValidationValue

  const useFieldConfig = pickUseFieldConfig<FieldValue>(props, validation, options?.entryCheck)
  // function useField<
  //                 FieldValue = any,
  //                 T extends HTMLElement = HTMLElement,
  //                 FormValues = Record<string, any>,
  const { input, meta } = useField<FieldValue, T>(name, useFieldConfig)

  // add our own value to the result by resolving error, helperText
  const { hint, label, placeholder } = useResolvedTexts(props, options?.labelsOverride)
  const { canFail, required, validate } = validation
  // A server-side rejection attributed to this field arrives as meta.submitError, which final-form does NOT
  // clear on change — only a subsequent submit or a form reset does. modifiedSinceLastSubmit is what actually flips
  // once the value changes after a failed submit, so it — not the presence of submitError itself — is what
  // suppresses the stale message once the user edits the field.
  const submitError = meta.modifiedSinceLastSubmit ? undefined : meta.submitError
  const fieldError: string | undefined = asString(meta.error) || asString(submitError)
  // A cross-field error is caused by editing a SIBLING, so this field is routinely untouched and would otherwise
  // disable Submit while displaying nothing — see `siblingTouched`. Two further conditions narrow WHICH untouched
  // field gets to speak, because a sibling edit reaches every field conditioned on the same discriminator, not just
  // the one being looked at:
  //
  // `hasValue` — an empty field's error is a prompt, not a correction. Picking a value in a type selector
  //   touches `entityType`, which four fields read; without this all four redden before anything is typed.
  // `!meta.active` — a field being typed into is mid-entry, not wrong. A format rule (`.email()`, `.phone()`)
  //   fails on every prefix, so without this the field goes red at keystroke 1 and stays red until the value is
  //   complete. Nothing is lost by waiting: blur sets `meta.touched`, which the first disjunct already covers.
  //
  // `false` from an unchecked Checkbox/Switch passes every `hasValue` conjunct, and both components render `error` for a
  // field that can fail, so a boolean field whose rule reads a sibling speaks on this path once that sibling is touched.
  // An empty array cannot come from AutoComplete (multiple mode never writes to the form) — it is `getInputValue`'s
  // `select-multiple` branch that produces one.
  const value = input.value as unknown
  const hasValue =
    value !== undefined &&
    value !== null &&
    value !== '' &&
    !(Array.isArray(value) && value.length === 0)
  const error: boolean =
    (!!meta.touched || (!!validation.siblingTouched && hasValue && !meta.active)) && !!fieldError
  // Reserve a blank helper line (' ') so siblings don't shift when an error appears; collapseHelperText opts a never-error field out. A Checkbox or Switch
  // renders no blank line whatever this is (`useSelectionFrame`).
  const emptyHelper = props.collapseHelperText ? '' : ' '
  // `error` already implies fieldError is set; the redundant-looking conjunct is what narrows it to string here.
  const helperText = error && fieldError ? fieldError : hint || emptyHelper

  const other = omitControlConfig<P>(props)

  return {
    canFail,
    config: { useFieldConfig, useValidatorConfig },
    error,

    helperText,
    input,
    isValidationPending,
    label,
    meta,
    other,
    placeholder,
    required,
    validate,
  }
}
