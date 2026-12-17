import * as libphonenumber from 'libphonenumber-js'
import { type AnySchema, addMethod, string } from 'yup'

import { initialValueTest } from './initialValueTest.ts'

// Augment with this custom validator
declare module 'yup' {
  interface StringSchema {
    phone(): this
  }
}

addMethod(string, 'phone', function (this, message: string) {
  return this.test({
    exclusive: true,
    message: message || 'phoneNumber', // message || I18n key
    name: 'phone',
    test: initialValueTest(isValid),
  })
})

const isValid = async <T extends AnySchema>(
  _schema: T,
  value: any,
  _parent: any,
  _context: any,
) => {
  let numberValue: string = value as string
  if (numberValue.includes(';')) {
    numberValue = numberValue.split(';')[0]
  }
  return libphonenumber.isValidNumber(numberValue)
}
