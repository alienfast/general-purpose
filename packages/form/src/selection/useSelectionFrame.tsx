/**
 * Checkbox and Switch render a bare `FormControlLabel`, which has nowhere to put a field's message. A boolean control whose schema can fail
 * wraps that label in a frame and renders the control's message or hint beneath it; one that cannot fail is returned unwrapped so it renders
 * exactly as before. Unlike every other field, no blank line is held for the message: under a box it reads as a gap in the list, so what is
 * below moves when the message shows. The wrapper never depends on `error`, so the input is not remounted while the user is on it; a conditional
 * rule turning on or off does add or remove it, and remounts the input.
 */
import { Box, FormHelperText } from '@mui/material'
import { type ReactNode, useId } from 'react'

// The frame takes over the label's own placement so wrapping it moves nothing: MUI gives `FormControlLabel` margins of -11px and 16px, which a
// `Stack` parent zeroes on its direct child, so the margins sit on the frame (the Stack then zeroes them there) and the label inside has none.
const FRAME_SX = {
  '& > .MuiFormControlLabel-root': { margin: 0 },
  display: 'inline-flex',
  flexDirection: 'column',
  marginLeft: '-11px',
  marginRight: '16px',
  verticalAlign: 'middle',
} as const

export interface UseSelectionFrameConfig {
  /** `useControl`'s `canFail`, and not a value-mode box, whose message belongs to the group around it. */
  enabled: boolean
  error: boolean
  helperText: string
}

export interface SelectionFrameInputProps {
  'aria-describedby'?: string
  'aria-invalid'?: true
}

export const useSelectionFrame = ({ enabled, error, helperText }: UseSelectionFrameConfig) => {
  const helperId = useId()
  const hasText = helperText.trim() !== ''
  const inputProps: SelectionFrameInputProps = enabled
    ? {
        'aria-describedby': hasText ? helperId : undefined,
        'aria-invalid': error ? true : undefined,
      }
    : {}

  const frame = (labelled: ReactNode): ReactNode =>
    enabled ? (
      // Not a `FormControl`: nested in the group's own, it would keep the input's focus to itself and the group's label would not highlight.
      <Box data-test="SelectionFrame" sx={FRAME_SX}>
        {labelled}
        {hasText && (
          <FormHelperText data-test="HelperText" error={error} id={helperId}>
            {helperText}
          </FormHelperText>
        )}
      </Box>
    ) : (
      labelled
    )

  return { frame, inputProps }
}
