import { Logger } from '@alienfast/logger'
import {
  DatePicker as MuiDatePicker,
  type DatePickerProps as MuiDatePickerProps,
} from '@mui/x-date-pickers'
import type { Dayjs } from 'dayjs'

import { memo } from 'react'
import { ffPropsAreEqual } from '../ffPropsAreEqual.ts'
import { type DateFieldProps, useDateField, useLocalDateField } from './useDateField.ts'

/** @see https://mui.com/x/react-date-pickers/date-picker/ */

const log = Logger.get('DatePicker')

// With dateOnly on, the field stores the picked calendar day as 'YYYY-MM-DD' — a Dayjs there would reach the wire
// as a UTC-shifted ISO timestamp, landing a day early at every positive offset. With it off (the default), the
// field stores the full instant as a Dayjs, matching DateTimePicker.
type FieldValue = Dayjs | string | null

export interface DatePickerProps extends DateFieldProps<MuiDatePickerProps> {
  /**
   * If true, the field submits the picked calendar day as 'YYYY-MM-DD' instead of the full instant. Only correct
   * when every reader of the stored value parses it back as a calendar day rather than converting an instant to
   * local time. Defaults to false.
   */
  dateOnly?: boolean
}

function DatePicker_(inProps: DatePickerProps) {
  const field = useDateField<FieldValue, DatePickerProps>(inProps, {
    dateOnly: inProps.dateOnly ?? false,
    forwardInputOnChange: true,
    log,
  })
  const { dateOnly, ...rest } = field.rest
  const { handleDateChange } = field
  const { localValue, markSelfWrite, setLocalValue } = useLocalDateField<FieldValue>(field)

  return (
    <MuiDatePicker
      {...rest}
      {...field.pickerProps}
      value={localValue}
      onChange={(date, context) => {
        field.entry.track(date, context)
        setLocalValue(date)
        // Typing is written here because MUI skips onAccept for a date equal to the last accepted one, which a model re-seed leaves behind. A view pick can
        // be a draft until accepted, so it waits for onAccept; null is the clear and writes at once.
        if (date === null || context.source !== 'view') {
          markSelfWrite(date)
          handleDateChange(date, context)
        }
      }}
      onAccept={(date, context) => {
        // Field edits were already written by onChange, so only a calendar pick lands here. A pick of the last-accepted date after a model re-seed fires
        // no onAccept at all and the form keeps the re-seeded date: a known gap, because onChange cannot tell that pick from a mobile draft.
        if (date !== null && context.source === 'view') {
          markSelfWrite(date)
          handleDateChange(date, context)
        }
      }}
    />
  )
}

export const DatePicker = memo(DatePicker_, ffPropsAreEqual(log)) as typeof DatePicker_
