import { type Decorator, type FormApi, getIn, type Unsubscribe } from 'final-form'

export function createScrollToErrorDecorator<FormValues>(): Decorator<FormValues> {
  return (form: FormApi<FormValues>) => {
    const getFirstErrorInput = (errors: object) => {
      if (typeof document === 'undefined') {
        return []
      }
      const inputs = Array.prototype.slice
        .call(document.forms)
        .reduce((accumulator, f) => accumulator.concat(Array.prototype.slice.call(f)), [])
      return inputs.find((input: any) => input.name && getIn(errors, input.name))
    }

    const scrollToFirstError = (errors: object) => {
      const errorInput = getFirstErrorInput(errors)
      if (errorInput) {
        if (errorInput.type === 'hidden') {
          errorInput.parentElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
        } else {
          errorInput.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      }
    }

    // Save original submit function
    const originalSubmit = form.submit

    // Subscribe to errors, and keep a local copy of them
    let state: { errors?: object; submitErrors?: object } = {}
    const baseUnsubscribe = form.subscribe(
      (nextState) => {
        state = nextState
      },
      { errors: true, submitErrors: true },
    )

    // What to do after submit
    const afterSubmit = () => {
      const { errors, submitErrors } = state
      if (errors && Object.keys(errors).length) {
        scrollToFirstError(errors)
      } else if (submitErrors && Object.keys(submitErrors).length) {
        scrollToFirstError(submitErrors)
      }
    }

    // Rewrite submit function
    form.submit = () => {
      const result = originalSubmit.call(form)
      if (result && typeof result.then === 'function') {
        // async
        result.then(afterSubmit, () => {})
      } else {
        // sync
        afterSubmit()
      }
      return result
    }

    const unsubscribe: Unsubscribe = () => {
      baseUnsubscribe()
      form.submit = originalSubmit
    }

    return unsubscribe
  }
}
