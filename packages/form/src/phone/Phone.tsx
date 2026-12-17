import '@alienfast/validation/localPhone' // make sure the phone validator is imported

import { Logger } from '@alienfast/logger'
import { Container, Item } from '@alienfast/ui/Layout'
import { type StandardTextFieldProps, TextField } from '@mui/material'
import * as libphonenumber from 'libphonenumber-js'
import {
  AsYouType,
  type CountryCode,
  type PhoneNumber,
  parsePhoneNumberWithError,
} from 'libphonenumber-js'
import { type ChangeEvent, memo, useContext, useMemo, useState } from 'react'
import type { ControlConfig } from '../ControlConfig.ts'
import { FormContext } from '../FormContext.ts'
import { ffPropsAreEqual } from '../ffPropsAreEqual.ts'
import type { ExtendMuiControl } from '../types.ts'
import { useControl } from '../useControl.ts'

const log = Logger.get('Phone')

// let libphonenumber: any = null
// use identical named chunk same as the phone validator/Phone component
// import('libphonenumber-js').then((module) => (libphonenumber = module))

type FieldValue = string

export interface PhoneProps extends ControlConfig, ExtendMuiControl<StandardTextFieldProps> {
  country?: CountryCode
  ext?: boolean
}

/**
 * Create a controlled MUI phone field with optional extension
 */

function Phone_(inProps: PhoneProps) {
  let _extValue: number | undefined
  let _numberValue: string | undefined
  let _ayt: AsYouType | undefined
  let _parsed: PhoneNumber | undefined // cached parse()
  const [counter, setCounter] = useState(0)
  const { margin } = useContext(FormContext)

  // chicken and the egg, we need to assign default props here but need to destructure them with our useControl hook
  const { country: _country = 'US', value: _value = undefined, ...restInProps } = inProps // default props
  const props = { country: _country, value: _value, ...restInProps } // reassembled props

  const resolveInputValues = (modelValue: string): { number: string; extension?: number } => {
    let numberValue = modelValue
    let extValue: number | undefined
    if (numberValue?.length && numberValue.includes(';')) {
      const results = numberValue.split(';')
      numberValue = results[0]
      if (results[1]?.length) {
        extValue = parseInt(results[1], 10)
      }
    } else {
      extValue = _extValue
    }
    return { extension: extValue, number: numberValue }
  }

  const parse = (_inputValue: FieldValue, name: string): string => {
    let e164 = _numberValue
    if (_numberValue && _numberValue !== '') {
      try {
        _parsed = parsePhoneNumberWithError(_numberValue, country)
        e164 = _parsed.number // libphonenumber.format(_parsed, 'E.164')
        if (ext && _extValue && String(_extValue) !== '') {
          e164 += `;${_extValue}`
        }
      } catch (_e) {
        log.debug('not a number', _numberValue)
        _parsed = undefined
      }
    }

    log.debug('parse', name, e164)
    return e164 || '' // type complaint
  }

  const formatPhoneWithMask = (str: FieldValue) => {
    if (!str) {
      return str
    }

    // on initial load, parse has yet to be called so initialize it if possible
    if (!_parsed && !_numberValue) {
      try {
        log.debug('initial load, triggering parse')
        _parsed = parsePhoneNumberWithError(str, props.country)
        _numberValue = _parsed.nationalNumber
        _extValue = _parsed.ext ? parseInt(_parsed.ext, 10) : undefined
      } catch (_e) {
        log.debug('not a number', _numberValue)
      }
    }

    /**
     * lazy to allow time to load the webpack chunk
     */
    if (!_ayt) {
      _ayt = new AsYouType(props.country)
    }

    const r = _ayt.input(_parsed ? _parsed.nationalNumber : str)
    _ayt.reset()

    log.debug('formatPhoneWithMask', str, r)
    return r
  }

  const changeNumber = (event: ChangeEvent<HTMLInputElement>) => {
    const etv = event.target.value
    log.debug('changeNumber', props.name, etv, event.currentTarget.value, event)
    _numberValue = etv
    // trigger change (final-form) -> parse -> update form state
    input.onChange({ target: { value: _numberValue } } as any)
  }

  const changeExtension = (event: ChangeEvent<HTMLInputElement>) => {
    const etv = event.target.value
    log.debug('changeExtension', props.name, etv)
    _extValue = etv ? parseInt(etv, 10) : undefined
    // trigger change (final-form) -> parse -> update form state
    input.onChange({ target: { value: _numberValue } } as any)
  }

  /**
   *
   */
  const control = useControl<FieldValue, PhoneProps>({
    ...{ format: formatPhoneWithMask, parse },
    ...props,
  })

  // avoid rerender for static object
  const FormHelperTextProps = useMemo(() => ({ 'data-test': 'HelperText' }), [])

  if (!libphonenumber) {
    log.debug('libphonenumber not loaded yet')
    setTimeout(() => setCounter(counter + 1), 1)
    return null
  }

  const { error, helperText, label, placeholder, input, other, required } = control
  const {
    className,
    country,
    disabled,
    ext,
    // inline,
    slotProps: otherSlotProps,
    // type,
    ...rest
  } = other

  // IMPORTANT - value MUST be defined otherwise it is viewed as uncontrolled, and therefore the
  //  floating label/dirty semantics won't work right. It CANNOT be undefined.

  // Disallow onChange here, we manually call it from our handlers below
  const { onChange, value, ...inputRestFF } = input

  const inputValues = resolveInputValues(value)
  // const phoneInputProps = PhoneInput.pick(props)
  const numberValue = inputValues.number || ''
  const extensionValue = inputValues.extension || ''

  // event handlers mismatch between FF and mui
  const inputRest = inputRestFF as any

  log.debug('render', props.name, input.value, numberValue, extensionValue, props, control, rest)
  return (
    <Container spacing={1} sx={{ flexDirection: { sm: 'row', xs: 'column' } }}>
      <Item>
        <TextField
          id={input.name}
          {...rest}
          fullWidth
          disabled={disabled}
          error={error}
          helperText={helperText}
          label={label}
          margin={margin}
          placeholder={placeholder}
          required={required}
          {...inputRest}
          onChange={changeNumber}
          value={numberValue}
          slotProps={{
            ...otherSlotProps,
            formHelperText: FormHelperTextProps as any,
            input: {
              ...otherSlotProps?.input,
              // inputComponent: PhoneInput as any,
            },
          }}
        />
      </Item>

      {ext && (
        <Item size="auto">
          <TextField
            sx={{ width: { sm: 80, xs: '100%' } }}
            disabled={disabled}
            margin={margin}
            name={`${input.name}Extension`}
            onChange={changeExtension}
            label="Ext"
            value={extensionValue}
            helperText=" "
            slotProps={{
              htmlInput: { maxLength: 6 },
              input: { ...otherSlotProps?.input },
            }}
          />
        </Item>
      )}
    </Container>
  )
}

export const Phone = memo(Phone_, ffPropsAreEqual(log)) as typeof Phone_
