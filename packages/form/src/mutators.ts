import type { MutableState, Mutator, Tools } from 'final-form'
import type { Mutators } from 'final-form-arrays'

// https://github.com/final-form/final-form-set-field-data
// https://github.com/final-form/react-final-form-arrays

/**
 * Usage: choose('enabled')
 */
const choose: Mutator = ([name], state, { changeValue }) => {
  changeValue(state, name, (_value) => true)
}
export type Choose = (name: string) => void

/**
 * Usage: setValue('deleted', true)
 */
const setValue = <FormValues>(
  [name, newValue]: any[],
  state: MutableState<FormValues, Partial<FormValues>>,
  { changeValue }: Tools<FormValues, Partial<FormValues>>,
) => {
  changeValue(state, name, (_value) => newValue)
}
export type SetValue = (name: string, newValue: any) => void

/**
 * Usage: setFieldTouched('phone')
 *
 * final-form only sets `touched` from a real blur event — a `setValue`-style mutator writes the value but never
 * touches the field, which silently withholds any resulting error (`useControl` gates error text on `touched`).
 * Call this after a programmatic write that can leave the field invalid, so the reason a disabled Submit stays
 * disabled is visible rather than silent.
 */
const setFieldTouched: Mutator = ([name], state) => {
  const field = state.fields[name]
  if (field) field.touched = true
}
export type SetFieldTouched = (name: string) => void

/**
 * Usage: revalidateEntry('birthDate')
 *
 * Changes no value. final-form re-runs validation after every mutator call, but never when only state held outside the form changes: a field whose
 * validator reads such state (a date field's entry check) calls this when that state flips. `<Form>` registers it by default.
 */
const revalidateEntry = <FormValues>(
  _args: unknown[],
  _state: MutableState<FormValues, Partial<FormValues>>,
): void => {}
export type RevalidateEntry = (name: string) => void

/**
 * Usage: arraySetValue('items', 'isDefault', false)
 */
const arraySetValue = <FormValues>(
  [arrayName, name, newValue]: any[],
  state: MutableState<FormValues, Partial<FormValues>>,
  { changeValue }: Tools<FormValues, Partial<FormValues>>,
) => {
  changeValue(state, arrayName, (array: any[]) => {
    if (array) {
      array.forEach((item: any) => {
        item[name] = newValue
      })
    }
    return array
  })
}
export type ArraySetValue = (arrayName: string, name: string, newValue: any) => void

export { arraySetValue, choose, revalidateEntry, setFieldTouched, setValue }

// add types for arrays individually - easier to use
export type Insert = Mutators['insert']
export type Move = Mutators['move']
export type Pop = Mutators['pop']
export type Push = Mutators['push']
export type Remove = Mutators['remove']
export type Shift = Mutators['shift']
export type Swap = Mutators['swap']
export type Unshift = Mutators['unshift']
