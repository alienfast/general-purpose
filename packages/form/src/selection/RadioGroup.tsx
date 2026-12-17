import { Logger } from '@alienfast/logger'
import {
  FormControl,
  FormHelperText,
  FormLabel,
  RadioGroup as MuiRadioGroup,
  type RadioGroupProps as MuiRadioGroupProps,
  useEventCallback,
} from '@mui/material'
import type { ChangeEvent } from 'react'
import { memo, useContext } from 'react'
import type { ControlConfig } from '../ControlConfig.ts'
import { FormContext } from '../FormContext.ts'
import { ffPropsAreEqual } from '../ffPropsAreEqual.ts'
import type { ExtendMuiControl } from '../types.ts'
import { useControl } from '../useControl.ts'

const log = Logger.get('RadioGroup')

export interface RadioGroupProps extends ControlConfig, ExtendMuiControl<MuiRadioGroupProps> {
  inline?: boolean

  /**
   * Display _children_ in a row (inline)
   */
  row?: boolean
}

function RadioGroup_<FieldValue>(inProps: RadioGroupProps) {
  // chicken and the egg, we need to assign default props here but need to destructure them with our useControl hook
  const {
    inline: _inline = false,
    /**
     * must use type="text" to prevent radio semantics from trying to determine value
     */
    type: _type = 'text',
    row: _row = false,
    ...restInProps
  } = inProps // default props
  const props = { inline: _inline, row: _row, type: _type, ...restInProps } // reassembled props

  const { margin } = useContext(FormContext)
  const control = useControl<FieldValue, RadioGroupProps>(props)
  const { error, helperText, input, label, required, other } = control

  const { inline, onChange: onChangeMui, row, ...rest } = other // mui
  const { onChange: onChangeFF, ...inputRestFF } = input // final form
  log.debug('render', props.name, input.value, props, control, rest)

  const debugOnChange = (event: ChangeEvent<HTMLElement>, value: string) => {
    log.debug('onChange', value, event)
  }

  const radioGroupProps = { ...rest, name: props.name, row }

  if (label && !rest['aria-label'] && typeof label === 'string') {
    radioGroupProps['aria-label'] = label
  }

  const onChange = useEventCallback((event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value

    // Call onChangeFF (Final Form) with just the value
    onChangeFF(value)

    // Call onChangeMui with event and value
    if (onChangeMui) {
      onChangeMui(event, value)
    }

    // Call debugOnChange with event and value
    debugOnChange(event, value)
  })

  // event handlers mismatch between FF and mui - keeping minimal typing for compatibility
  const inputRest = inputRestFF as Omit<typeof inputRestFF, 'onChange' | 'onFocus' | 'onBlur'>

  return (
    <FormControl sx={[!inline && { display: 'flex' }]} {...{ error, margin, required }}>
      {label && <FormLabel htmlFor={props.name}>{label}</FormLabel>}
      <MuiRadioGroup {...radioGroupProps} {...inputRest} onChange={onChange} />
      {helperText && <FormHelperText data-test="HelperText">{helperText}</FormHelperText>}
    </FormControl>
  )
}
// this memo+comparator causes huge problems with typescript and generics.
// @see https://github.com/DefinitelyTyped/DefinitelyTyped/issues/37087#issuecomment-656596623
export const RadioGroup = memo(RadioGroup_, ffPropsAreEqual(log)) as typeof RadioGroup_
