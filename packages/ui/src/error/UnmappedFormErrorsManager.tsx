import type { ReactElement, ReactNode } from 'react'

import { FormSpy } from 'react-final-form'

import { unmappedSubmitErrors } from './unmappedSubmitErrors.ts'

export interface UnmappedFormErrorsManagerArg {
  errors: ReactNode
}

export interface UnmappedFormErrorsManagerProps {
  children: (renderArgs: UnmappedFormErrorsManagerArg) => ReactElement
}

export const UnmappedFormErrorsManager = (props: UnmappedFormErrorsManagerProps) => {
  const { children } = props
  return (
    // `modified` re-renders this on every field registration/unregistration (final-form recomputes it whenever the
    // registered-field set changes), not just on a new submitErrors — otherwise a field that registers after a
    // failed submit renders its own message via useControl while getRegisteredFields() below still reads the
    // pre-registration snapshot from the last submitErrors-triggered render, showing the same message twice.
    <FormSpy subscription={{ modified: true, submitErrors: true }}>
      {({ form, submitErrors }) => {
        const errors = unmappedSubmitErrors(submitErrors, form.getRegisteredFields())
        return children({ errors })
      }}
    </FormSpy>
  )
}
