import { Logger } from '@alienfast/logger'
import {
  FormControlLabel,
  Switch as MuiSwitch,
  type SwitchProps as MuiSwitchProps,
} from '@mui/material'

import { memo, type Ref, useMemo } from 'react'
import type { ControlConfig } from '../ControlConfig.ts'
import { ffPropsAreEqual } from '../ffPropsAreEqual.ts'
import type { ExtendMuiControl } from '../types.ts'
import { useControl } from '../useControl.ts'
import { useSelectionFrame } from './useSelectionFrame.tsx'

const log = Logger.get('Switch')

export interface SwitchProps extends ControlConfig, ExtendMuiControl<MuiSwitchProps> {
  // MUI v9 removed `inputRef` from SwitchProps; the input ref now travels through `slotProps.input.ref`.
  // We keep a top-level `inputRef` prop for ergonomics and route it to the underlying input below.
  inputRef?: Ref<HTMLInputElement>
}

function Switch_<FieldValue = boolean>(props: SwitchProps) {
  // type:checkbox is applied inside the MuiSwitch, but FinalForm needs to know about it in order to unpack the value, otherwise we get console errors
  const modProps = useMemo(() => ({ ...{ type: 'checkbox' }, ...props }), [props])

  const control = useControl<FieldValue, SwitchProps>(modProps, { labelsOverride: 'floating' }) // override any use of 'placeholder' here otherwise label does not show
  const { canFail, error, helperText, input, label, other } = control
  const { classes, className, disabled, inputRef, ...rest } = other
  log.debug('render', input.name, input.value)
  const { value, ...inputRestFF } = input

  // event handlers mismatch between FF and mui
  const inputRest = inputRestFF as any

  const { frame, inputProps } = useSelectionFrame({ enabled: canFail, error, helperText })

  return frame(
    <FormControlLabel
      {...{ classes, className, disabled }}
      label={label || ''}
      control={
        <MuiSwitch
          slotProps={{ input: { ref: inputRef, role: 'switch', ...inputProps } }}
          {...rest}
          {...inputRest}
        />
      }
    />,
  )
}

export const Switch = memo(Switch_, ffPropsAreEqual(log)) as typeof Switch_
