import { Logger } from '@alienfast/logger'
import { sxxRest } from '@alienfast/ui/ExtendMui'
import {
  DateField as MuiDateField,
  type DateFieldProps as MuiDateFieldProps,
} from '@mui/x-date-pickers'

import { memo } from 'react'
import { ffPropsAreEqual } from '../ffPropsAreEqual.ts'
import { type DateFieldProps, useDateField, useLocalDateField } from './useDateField.ts'

const log = Logger.get('DateText')

// The submitted value is the calendar day the user picked, not an instant — a Dayjs here would reach the wire as a
// UTC-shifted ISO timestamp, landing a day early at every positive offset.
type FieldValue = string | null

export interface DateTextProps extends DateFieldProps<MuiDateFieldProps> {}

function DateText_(inProps: DateTextProps) {
  const field = useDateField<FieldValue, DateTextProps>(inProps, {
    dateOnly: true,
    forwardInputOnChange: false,
    log,
  })
  const { entry, handleDateChange, inline, label, textField } = field
  const { fullWidth, ...rest } = field.rest
  const { localValue, markSelfWrite, setLocalValue } = useLocalDateField<FieldValue>(field)

  return (
    <MuiDateField
      // sxxRest merges caller sx onto the base; full-width-by-default via display:flex unless fullWidth={false}
      {...sxxRest(!inline && fullWidth !== false ? { display: 'flex' } : {}, rest)}
      fullWidth={fullWidth}
      fieldRef={entry.fieldRef}
      slotProps={{ textField }}
      label={label}
      value={localValue} // explicit null for no value - undefined defaults to now
      onChange={(date, context) => {
        // Track MUI's own draft, including an invalid intermediate, so the controlled value never hands back
        // something it is not already holding and resets the sections being typed into.
        entry.track(date, context)
        setLocalValue(date)
        markSelfWrite(date)
        handleDateChange(date, context)
      }}
    />
  )
}

export const DateText = memo(DateText_, ffPropsAreEqual(log)) as typeof DateText_
