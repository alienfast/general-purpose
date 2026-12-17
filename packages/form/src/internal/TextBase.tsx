import { isBlank } from '@alienfast/common/util/isBlank'
import { Logger } from '@alienfast/logger'
import { sxxRest } from '@alienfast/ui/ExtendMui'
import { chain } from '@alienfast/ui/util/chain'
import { type StandardTextFieldProps, TextField, useEventCallback } from '@mui/material'

import { useContext, useMemo } from 'react'
import type { ControlConfig } from '../ControlConfig.ts'
import { FormContext } from '../FormContext.ts'
import type { ExtendMuiControl } from '../types.ts'
import { useControl } from '../useControl.ts'

const log = Logger.get('TextBase')

export interface TextBaseProps extends ControlConfig, ExtendMuiControl<StandardTextFieldProps> {
  inline?: boolean
}

export function TextBase<FieldValue>({
  fullWidth = true,
  inline = false,
  ...restProps
}: TextBaseProps) {
  const props = { fullWidth, inline, ...restProps }
  const { margin } = useContext(FormContext)
  const control = useControl<FieldValue, TextBaseProps>(props)

  log.debug(props.name, ' useFieldConfig: ', control.config.useFieldConfig)

  const { error, helperText, input, label, placeholder, required, other } = control
  const { checked, onChange: onChangeFF, type, value, ...inputRestFF } = input // final form
  const { inline: inlineFromOther, slotProps, onChange: onChangeMui, ...rest } = other // mui

  log.debug(
    'render',
    props.name,
    ' value: [',
    input.value,
    '] props:',
    props,
    ' control:',
    control,
    ' rest:',
    rest,
  )

  // IMPORTANT - value MUST be defined otherwise it is viewed as uncontrolled,
  //  It CANNOT be undefined unless you want it to be uncontrolled.
  const v = isBlank(value) ? '' : value

  // avoid rerender for static object
  const FormHelperTextProps = useMemo(() => ({ 'data-test': 'HelperText' }), [])

  const onChange = useEventCallback((value) => {
    chain(onChangeFF, onChangeMui)(value)
  })

  // event handlers mismatch between FF and mui
  const inputRest = inputRestFF as any

  return (
    <TextField
      // id={input.name} cannot use this because duplicate presentation of forms cause browser errors
      // sxxRest merges caller sx onto the base; full-width-by-default via display:flex unless fullWidth={false}
      {...sxxRest(!inlineFromOther && fullWidth !== false ? { display: 'flex' } : {}, rest)}
      //
      value={v}
      error={error}
      helperText={helperText}
      label={label}
      margin={margin}
      onChange={onChange}
      placeholder={placeholder}
      required={required}
      type={type || 'text'}
      slotProps={{
        ...slotProps,
        formHelperText: { ...slotProps?.formHelperText, ...(FormHelperTextProps as any) },
        htmlInput: { ...slotProps?.htmlInput },
        input: { ...slotProps?.input, ...inputRest },
      }}
    />
  )
}

// DO NOT memoize this here, do it in one of the concrete parent components
// export const TextBase = memo(TextBaseFn, ffPropsAreEqual(log))
