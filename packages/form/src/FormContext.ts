import type { T } from '@alienfast/common/i18n/T'
import type { AnyObject, ObjectSchema, ValidateOptions } from '@alienfast/validation/base'
import { createContext } from 'react'

import type { Labels, Margin } from './types.ts'

export interface FormContextArgs {
  id?: string
  labels?: Labels
  margin?: Margin
  schema?: ObjectSchema<AnyObject, AnyObject>
  t: T
  validateOptions: ValidateOptions
}

export const FormContext = createContext<FormContextArgs>({} as any)
