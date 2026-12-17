import type { AnyObject, InternalOptions, ValidateOptions } from './yup.ts'

export function validatorOptionsMerge(
  vo: ValidateOptions<AnyObject> | InternalOptions<AnyObject>,
  c: AnyObject,
): ValidateOptions<AnyObject> {
  let validateOptions: ValidateOptions<AnyObject>
  if (vo) {
    validateOptions = vo
    if (vo.context) {
      validateOptions.context = { ...vo.context, ...c }
    } else {
      validateOptions.context = c
    }
  } else {
    validateOptions = { context: c }
  }

  return validateOptions
}
