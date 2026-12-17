/**
 * The wiring every `@alienfast/form` date field shares: format/parse, the form control, the entry check, the change handler and the text field slot
 * props. A component keeps only what differs between them: which MUI root it renders, how it displays and writes its value.
 */

import type { Log } from '@alienfast/logger'
import type { Dayjs } from 'dayjs'
import { type FocusEvent, useContext, useMemo } from 'react'
import type { ControlConfig } from '../ControlConfig.ts'
import { FormContext } from '../FormContext.ts'
import type { ExtendMuiControl } from '../types.ts'
import { useControl } from '../useControl.ts'
import { type DateEntry, useDateEntry, useDateEntryModelSync } from './useDateEntry.ts'
import { useDateFormatHelpers } from './useDateFormatHelpers.ts'
import { useHandleDateChange } from './useHandleDateChange.ts'
import { useLocalDateValue } from './useLocalDateValue.ts'

export interface DateFieldBaseProps {
  /**
   * if true, a null/undefined value will default to new Date()
   */
  defaultNow?: boolean
  inline?: boolean
}

/** The props every date field takes on top of its MUI root's own. */
export type DateFieldProps<MuiProps> = ControlConfig &
  ExtendMuiControl<MuiProps, Extract<'format' | 'onChange', keyof MuiProps>> &
  DateFieldBaseProps

export const useDateField = <
  FieldValue extends Dayjs | string | null,
  P extends ControlConfig & DateFieldBaseProps,
>(
  inProps: P,
  options: {
    /** Form state holds the 'YYYY-MM-DD' calendar day instead of a Dayjs; see useDateFormatHelpers. */
    dateOnly: boolean | undefined
    /** DatePicker hands final-form's onChange to the htmlInput; DateText and DateTimePicker drop it and call it from their own handlers. */
    forwardInputOnChange: boolean
    log: Log
  },
) => {
  const { dateOnly, forwardInputOnChange, log } = options
  const props: P = {
    ...inProps,
    defaultNow: inProps.defaultNow ?? false,
    inline: inProps.inline ?? false,
  }

  const { format, parse, toDayjs } = useDateFormatHelpers<FieldValue>({
    dateOnly,
    defaultNow: props.defaultNow,
    log,
  })
  const { margin } = useContext(FormContext)
  const entry = useDateEntry(props.name)
  const control = useControl<FieldValue, P>(
    { ...{ format, parse }, ...props },
    { entryCheck: entry.entryCheck },
  )
  const { error, helperText, input, label, meta, placeholder, required, other } = control
  const { defaultNow, inline, ...rest } = other
  // The MUI components' onChange/onAccept always hand back a Dayjs, even where FieldValue (the registered field's own
  // type) is the date-only string — see useHandleDateChange's FieldValue doc for why the two can differ.
  const { handleDateChange } = useHandleDateChange<Dayjs | null>({ log, onChange: input.onChange })

  log.debug('render', props.name, input.value, props, control, rest)

  const { onChange, value, onBlur, onFocus, ...inputRestFF } = input

  const inputRest = (forwardInputOnChange ? { onChange, ...inputRestFF } : inputRestFF) as any

  // Memoize to avoid rerender for static object
  const FormHelperTextProps = useMemo(() => ({ 'data-test': 'HelperText' }), [])

  const textField = {
    error,
    helperText,
    margin,
    // Pass blur/focus handlers at textField level for MUI X pickers and DateField spinbuttons
    onBlur: (event: FocusEvent<HTMLElement>) => {
      entry.evaluate()
      onBlur(event as FocusEvent<HTMLInputElement>)
    },
    onFocus: onFocus as any,
    required,
    // v9: PickersTextField moves native input attributes under slotProps.htmlInput and
    // nests helper-text props under slotProps.formHelperText
    slotProps: {
      formHelperText: FormHelperTextProps as any,
      htmlInput: { ...inputRest, placeholder },
    },
  }

  return {
    entry,
    handleDateChange,
    initial: meta.initial as Dayjs | string | null | undefined,
    inline,
    label,
    parse,
    /** What a picker (not DateField) takes after its `rest`: the flex sx, the text field slots and the label. */
    pickerProps: {
      label,
      slotProps: {
        // Replaces the picker's own internal field ref rather than forking it, so the picker's clear and field-view focus can no longer reach the field.
        field: { fieldRef: entry.fieldRef },
        textField,
      },
      sx: [!inline && { display: 'flex' }],
    },
    /** The caller's props with the control config and this hook's own stripped. */
    rest,
    textField,
    toDayjs,
    value,
  }
}

/**
 * Form state may be the 'YYYY-MM-DD' string while MUI X is controlled with a Dayjs, so the display conversion is separate — and it is held locally rather
 * than re-derived per render, so a mid-entry intermediate that parses to null does not blank the sections the user is still typing into. See
 * useLocalDateValue.
 */
export const useLocalDateField = <FieldValue extends Dayjs | string | null>(field: {
  entry: DateEntry
  initial: Dayjs | string | null | undefined
  toDayjs: (value: FieldValue) => Dayjs | null
  value: FieldValue
}) => {
  const { entry, initial, toDayjs, value } = field
  const local = useLocalDateValue<FieldValue>({ initial, toDayjs, value })

  useDateEntryModelSync(entry, { displayed: local.localValue, initial, value })

  return local
}
