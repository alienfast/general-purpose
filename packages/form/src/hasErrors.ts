import type { AnyObject } from 'final-form'

export const hasErrors = (errors: AnyObject) => {
  if (!errors) {
    return false
  }
  let hasError = false
  const keys = Object.keys(errors)
  for (const key of keys) {
    if (errors[key]) {
      hasError = true
      break
    }
  }

  return hasError
}
