import { Logger } from '@alienfast/logger'
import { Button, type ButtonProps } from '@alienfast/ui/button/Button'

import { FormSpy } from 'react-final-form'

const log = Logger.get('Submit')

export interface SubmitProps extends ButtonProps {
  /**
   * Allow pristine override
   *  use case:
   *   - stepper with each step having its own form; going back to this step will not allow going forward, as the form is 'pristine')
   *   - form with a set of radio buttons with the default/best option already pre-selected
   */
  ignorePristine?: boolean
}

/**
 * Never waits after a failed submit, whatever the failure was: a form that must not let a refused submit be repeated holds Save itself through `disabled`.
 *
 * https://github.com/final-form/react-final-form/issues/258
 */
export const Submit = (props: SubmitProps) => {
  const { disabled, children = 'Submit', ignorePristine, ...rest } = props

  return (
    <FormSpy
      subscription={{
        hasValidationErrors: true,
        pristine: true,
        submitting: true,
      }}
    >
      {(spied) => {
        // disable when marked as such or errors
        log.debug('render', props, spied)
        const { hasValidationErrors, pristine, submitting } = spied

        // allow pristine override
        const myPristine = ignorePristine ? false : pristine

        // @see sandbox https://github.com/final-form/react-final-form/issues/258#issuecomment-1596193795
        const isDisabled = disabled || myPristine || hasValidationErrors || submitting

        return (
          <Button
            type="submit"
            variant="contained"
            {...rest}
            disabled={isDisabled}
            loading={submitting}
          >
            {children}
          </Button>
        )
      }}
    </FormSpy>
  )
}
