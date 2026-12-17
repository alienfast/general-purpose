import { styled } from '@mui/material/styles'

import {
  type Args,
  createIconButton,
  type UiIconButtonProps,
} from '../icon-button/createIconButton.tsx'

/**
 * Backs the row-action buttons; it currently adds no styling over createIconButton.
 */
export function createIconActionButton(args: Args) {
  return styled(createIconButton(args))<UiIconButtonProps>(() => ({}))
}
