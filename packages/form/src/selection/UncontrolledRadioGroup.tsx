import type { ExtendMui } from '@alienfast/ui/ExtendMui'
import type { WithRequired } from '@alienfast/ui/types'
import {
  FormControl,
  FormHelperText,
  FormLabel,
  RadioGroup as MuiRadioGroup,
  type RadioGroupProps,
} from '@mui/material'
import type { ReactNode } from 'react'

export interface UncontrolledRadioGroupProps
  extends WithRequired<ExtendMui<RadioGroupProps>, 'name'> {
  label?: ReactNode
  disabled?: boolean
  errorText?: string
  hint?: string
  required?: boolean
  /** Stretches the wrapping `FormControl` (inline-flex by default) to its parent's width. */
  fullWidth?: boolean
}

export const UncontrolledRadioGroup = (props: UncontrolledRadioGroupProps) => {
  const { disabled, errorText, fullWidth, hint, label, required, ...rest } = props
  return (
    <FormControl error={!!errorText} required={required} disabled={disabled} fullWidth={fullWidth}>
      {label && <FormLabel htmlFor={props.name}>{label}</FormLabel>}
      <MuiRadioGroup {...rest} />
      {(errorText || hint) && (
        <FormHelperText data-test="HelperText">{errorText || hint || ''}</FormHelperText>
      )}
    </FormControl>
  )
}
