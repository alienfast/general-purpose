import { Logger } from '@alienfast/logger'
import {
  FormControlLabel,
  Checkbox as MuiCheckbox,
  type CheckboxProps as MuiCheckboxProps,
} from '@mui/material'
import { memo, type Ref } from 'react'
import type { ControlConfig } from '../ControlConfig.ts'
import { ffPropsAreEqual } from '../ffPropsAreEqual.ts'
import { sameMembers } from '../internal/sameMembers.ts'
import type { ExtendMuiControl } from '../types.ts'
import { useControl } from '../useControl.ts'
import { useSelectionFrame } from './useSelectionFrame.tsx'

const log = Logger.get('Checkbox')

export interface CheckboxProps extends ControlConfig, ExtendMuiControl<MuiCheckboxProps> {
  // MUI v9 removed `inputRef` from CheckboxProps; the input ref now travels through `slotProps.input.ref`.
  // We keep a top-level `inputRef` prop for ergonomics and route it to the underlying input below.
  inputRef?: Ref<HTMLInputElement>
}

function CheckboxComponent<FieldValue = boolean>(props: CheckboxProps) {
  // A value-mode selection compares as a set: final-form's default `===` sees the new array react-final-form builds on every toggle as a change.
  const isEqual =
    props.value !== undefined && props.isEqual === undefined ? sameMembers : props.isEqual
  const control = useControl<FieldValue, CheckboxProps>(
    { ...props, isEqual, type: 'checkbox' },
    { labelsOverride: 'floating' },
  ) // override any use of 'placeholder' here otherwise label does not show
  const { canFail, error, helperText, input, label, other } = control
  const { classes, className, disabled, inputRef, ...rest } = other
  log.debug('render', input.name)
  // A value-mode box shares its field with the rest of its group, so the message belongs to the `SelectionGroup` named for the field.
  const { frame, inputProps } = useSelectionFrame({
    enabled: canFail && props.value === undefined,
    error,
    helperText,
  })
  return frame(
    <FormControlLabel
      {...{ classes, className, disabled }}
      label={label || ''}
      control={
        <MuiCheckbox
          {...(rest as any)}
          {...input}
          slotProps={{ input: { ref: inputRef, ...inputProps } }}
        />
      }
    />,
  )
}

// this memo+comparator causes huge problems with typescript and generics.
// @see https://github.com/DefinitelyTyped/DefinitelyTyped/issues/37087#issuecomment-656596623
export const Checkbox = memo(CheckboxComponent, ffPropsAreEqual(log)) as typeof CheckboxComponent
