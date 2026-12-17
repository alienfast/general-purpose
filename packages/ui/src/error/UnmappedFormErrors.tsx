import { Collapse } from '@mui/material'
import { Children, type ComponentType, type ReactNode } from 'react'

import { AlertContent, type AlertContentProps } from '../AlertContent.tsx'
import { UnmappedFormErrorsManager } from './UnmappedFormErrorsManager.tsx'

export interface UnmappedFormErrorsProps {
  /**
   * external errors passed in via children will override unmapped errors
   */
  children?: ReactNode
  component?: ComponentType<any>
  /** sx for the internal AlertContent — DialogContentError passes a compact seam-tightening `mt`. */
  alertSx?: AlertContentProps['sx']
}

/**
 * Collapsed catch-all to display errors given or unmapped errors from a form
 */
export const UnmappedFormErrors = (props: UnmappedFormErrorsProps) => {
  const { children, component, alertSx, ...rest } = props
  const Component = component || 'div'

  const render = (message: ReactNode) => (
    <Collapse in={!!Children.count(message)}>
      <Component {...rest}>
        <AlertContent sx={alertSx}>{message}</AlertContent>
      </Component>
    </Collapse>
  )

  // External errors (children — e.g. stripe, or a formless dialog's mutation error) override form errors and
  // need no form context, so they render before the FormSpy branch, which throws outside a <Form>. Formless
  // call sites must therefore render this conditionally on the error's presence.
  if (children) return render(children)

  return <UnmappedFormErrorsManager>{({ errors }) => render(errors)}</UnmappedFormErrorsManager>
}
