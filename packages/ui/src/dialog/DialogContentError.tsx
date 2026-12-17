import { DialogContent, type DialogContentProps } from '@mui/material'
import type { SxProps, Theme } from '@mui/material/styles'

import { sxxRest } from '../ExtendMui.ts'
import { UnmappedFormErrors } from '../error/UnmappedFormErrors.tsx'

// mt: -2 tightens the seam against the DialogContent above: two stacked DialogContents would otherwise double their padding.
const errorAlertSx: SxProps<Theme> = { mt: -2 }

export const DialogContentError = (props: DialogContentProps) => {
  return (
    <UnmappedFormErrors component={DialogContent} alertSx={errorAlertSx} {...sxxRest({}, props)} />
  )
}
