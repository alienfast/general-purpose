import { Button as MuiButton, type ButtonProps as MuiButtonProps } from '@mui/material'
import type { Ref } from 'react'
import { type UseClickProps, useClick, useClickOmit, useClickPick } from '../useClick.tsx'

export interface ButtonProps extends MuiButtonProps, UseClickProps<MuiButtonProps> {
  ref?: Ref<HTMLButtonElement>
}

/**
 * Enhance default props on buttons.
 *
 * If variant is not contained, use `color='primary'`
 *
 * @param props
 */
export const Button = (props: ButtonProps) => {
  const { variant, color, ref, ...propRest } = props

  let defaultedProps: ButtonProps
  if (variant !== 'contained' && variant !== 'outlined' && !color) {
    defaultedProps = { ...propRest, color: 'primary' }
  } else {
    defaultedProps = props
  }
  const clickProps = useClick<MuiButtonProps, ButtonProps>(
    useClickPick<MuiButtonProps, ButtonProps>(defaultedProps),
  )
  const rest = useClickOmit<MuiButtonProps, ButtonProps>(defaultedProps)
  return (
    <MuiButton
      ref={ref}
      {...clickProps}
      {
        ...(rest as any) /* https://github.com/mui-org/material-ui/pull/16315 */
      }
    />
  )
}
