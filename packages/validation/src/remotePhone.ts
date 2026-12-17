import * as Fetch from '@alienfast/common/Fetch'
import { getHost } from '@alienfast/ui/host'
import { type AnySchema, addMethod, string } from 'yup'

import { initialValueTest } from './initialValueTest.ts'

// Augment with this custom validator
declare module 'yup' {
  interface StringSchema {
    remotePhone(): this
  }
}

export interface RemotePhoneValidationResponse {
  valid: boolean
  transform?: string
}

/** Asks the `api` subdomain's `/validators/phone?value=` endpoint, which answers `RemotePhoneValidationResponse`. */
addMethod(string, 'remotePhone', function (this, message: string) {
  return this.test({
    exclusive: true,
    message: message || 'phoneNumber', // message || I18n key
    name: 'remotePhone',
    test: initialValueTest(isValid),
  })
})

const isValid = async <T extends AnySchema>(
  _schema: T,
  value: any,
  _parent: any,
  _context: any,
) => {
  const url = getHost().createUrl({ path: '/validators/phone', subdomain: 'api' })
  const fetchResponse = await Fetch.get(`${url}?value=${encodeURIComponent(value as string)}`)

  const json: RemotePhoneValidationResponse = await fetchResponse.json()
  return json.valid
}
