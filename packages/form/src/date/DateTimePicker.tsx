import { Logger } from '@alienfast/logger'
import {
  DateTimePicker as MuiDateTimePicker,
  type DateTimePickerProps as MuiDateTimePickerProps,
} from '@mui/x-date-pickers'
import type { Dayjs } from 'dayjs'

import { memo } from 'react'
import { ffPropsAreEqual } from '../ffPropsAreEqual.ts'
import { useDateEntryModelSync } from './useDateEntry.ts'
import { type DateFieldProps, useDateField } from './useDateField.ts'

const log = Logger.get('DateTimePicker')

type FieldValue = Dayjs | null

export interface DateTimePickerProps extends DateFieldProps<MuiDateTimePickerProps> {}

function DateTimePicker_(inProps: DateTimePickerProps) {
  const field = useDateField<FieldValue, DateTimePickerProps>(inProps, {
    dateOnly: undefined,
    forwardInputOnChange: false,
    log,
  })
  const { entry, handleDateChange, initial, parse, rest, value } = field

  const initialValue = parse(value, inProps.name)
  useDateEntryModelSync(entry, { displayed: initialValue, initial, value })

  return (
    <MuiDateTimePicker
      {...rest}
      {...field.pickerProps}
      value={initialValue} // explicit null for no value - undefined defaults to now
      onChange={(date, context) => {
        entry.track(date, context)
        handleDateChange(date, context as any)
      }}
    />
  )
}

export const DateTimePicker = memo(DateTimePicker_, ffPropsAreEqual(log)) as typeof DateTimePicker_
