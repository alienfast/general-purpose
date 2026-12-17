import { Dialog, type DialogProps } from '@mui/material'

/**
 * Confirmation dialogs require users to explicitly confirm their choice
 * before an option is committed.
 */
export const Confirmation = (props: DialogProps) => {
  const { onClose, ...rest } = props
  return (
    <Dialog
      onClose={(event, reason) => {
        if (reason === 'backdropClick') return // disable backdrop click
        if (reason === 'escapeKeyDown') return // disable escape key (v9 removed disableEscapeKeyDown)
        if (onClose) onClose(event, reason)
      }}
      {...rest}
    />
  )
}
