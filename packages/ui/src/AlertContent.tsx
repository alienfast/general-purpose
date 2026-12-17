import { Logger } from '@alienfast/logger'
import { Alert, type AlertProps, AlertTitle } from '@mui/material'
import { Children, type ReactNode } from 'react'

const log = Logger.get('AlertContent')

export type AlertContentSeverity = 'error' | 'warning' | 'info' | 'success'

export interface AlertContentProps extends Omit<AlertProps, 'severity' | 'title'> {
  severity?: AlertContentSeverity
  /** Lead line rendered as AlertTitle, which carries MUI's optical icon alignment — never nudge children with margin instead. */
  title?: ReactNode
}

/**
 * Inline status alert. Narrows MUI Alert to an outlined look — severity icon + text; the severity
 * tint, border, and radius come from the theme's Alert — so inline messaging (error by
 * default; warning/info/success supported) shares one visual language with snackbar/toast errors.
 * String children are joined with ', ' (multiple error messages); element children render as-is.
 */
export const AlertContent = (props: AlertContentProps) => {
  const { children, severity = 'error', title, ...rest } = props
  log.debug('render', props)

  const parts = Children.toArray(children)
  const content =
    parts.length > 0 && parts.every((part) => typeof part === 'string' || typeof part === 'number')
      ? parts.join(', ')
      : children

  return (
    <Alert severity={severity} variant="outlined" {...rest}>
      {/* biome-ignore lint/plugin: this IS the sanctioned AlertTitle render the no-raw-alert-title plugin points the `title` prop path to. */}
      {title != null && <AlertTitle>{title}</AlertTitle>}
      {content}
    </Alert>
  )
}
