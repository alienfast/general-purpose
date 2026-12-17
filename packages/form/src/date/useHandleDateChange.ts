import type { Log } from '@alienfast/logger'
import type { DateValidationError } from '@mui/x-date-pickers'
import type { Dayjs } from 'dayjs'
import type { FieldInputProps } from 'react-final-form'

// FieldValue names the registered field's own value type, not the picker's raw output — MUI's picker components
// always hand back a Dayjs via onChange (see handleDateChange below) regardless of whether the field stores a
// Dayjs (DateTimePicker) or the date-only string DatePicker and DateText write through their dateOnly parse.
// This documents the asymmetry; it cannot enforce it. react-final-form types onChange as `(event: ChangeEvent<T> |
// any) => void`, and the `| any` collapses the parameter to `any` for every T, so a caller whose FieldValue
// disagrees with what it writes still compiles. The behavioural pin is the test suite: useDateFormatHelpers.test.ts
// covers the hook seam, and dropping `dateOnly` from DateText reddens its story arms.
export const useHandleDateChange = <FieldValue extends Dayjs | string | null>(options: {
  log: Log
  onChange: FieldInputProps<FieldValue>['onChange']
}) => {
  const { log, onChange } = options
  const handleDateChange = (
    inputDate: FieldValue,
    // DateField hands a FieldChangeHandlerContext (validationError alone) where the pickers hand a
    // PickerChangeHandlerContext (which adds `source`). Naming only the member this hook reads accepts both
    // without importing from @mui/x-date-pickers/internals, where the field-side type lives.
    context: { validationError: DateValidationError },
  ) => {
    log.debug('handleDateChange inputDate: ', inputDate, ' context: ', context)

    // Always update form state - validation errors are handled by form validation
    // Blocking updates on validationError prevented partial date entry from working
    onChange({ target: { value: inputDate } } as any)
  }

  return { handleDateChange }
}
