import * as Fetch from '@alienfast/common/Fetch'
import { Logger } from '@alienfast/logger'
import { getHost } from '@alienfast/ui/host'
import { type AnySchema, addMethod, string } from 'yup'

import './dependsOn.ts'
import { initialValueTest } from './initialValueTest.ts'

const log = Logger.get('uniqueOrSelf')

// Augment with this custom validator
declare module 'yup' {
  interface StringSchema {
    uniqueOrSelf(clazz?: string): this
  }
}

export interface UniqueOrSelfValidationResponse {
  valid: boolean
  transform?: string
}

/**
 * Enforces uniqueness for the given combination of:
 * a) attribute and class IF class is provided; or
 * b) attribute and class from root `id` (id). Parent value will be excluded from the uniqueness check,
 *      meaning that if I am editing my profile and re-type my own email, it is valid.
 *      This is fallback behavior if class is not specified.
 *
 * Asks the `api` subdomain's `/validators/uniqueness?value=&attribute=` endpoint (plus `class` or `id`), which answers `UniqueOrSelfValidationResponse`.
 */
addMethod(string, 'uniqueOrSelf', function (this, klass: any, message: string) {
  // `parent.id` below is what excludes the record from its own uniqueness check, so the field has to re-validate
  // if it ever arrives late — an id resolved after mount would otherwise leave the row colliding with itself.
  return this.dependsOn('id').test({
    exclusive: true,
    message: message || 'uniqueOrSelf', // message || I18n key
    name: 'uniqueOrSelf',
    // A missed short-circuit is costly here: the server excludes self only via `id`, never sent alongside `class`, so the row matches itself.
    // `id` reaches the query only without a class (see `isServerValid`), so only then is it a sibling the predicate reads.
    test: initialValueTest(
      async (schema, value, parent, context) => {
        const result = await isServerValid(schema, value as string, parent, context, klass)
        if (process.env.NODE_ENV !== 'production') {
          log.debug('valid?', result)
        }
        return result
      },
      klass ? [] : ['id'],
    ),
  })
})

async function isServerValid<T extends AnySchema>(
  schema: T,
  value: string,
  parent: any,
  _context: any,
  klass: any,
) {
  const attribute = (schema as any).fieldName // This is forcibly set in ValidateField.tsx

  const id = parent ? (parent.id === undefined ? null : `${String(parent.id)}`) : null
  let queryArgs = `?value=${encodeURIComponent(value)}&attribute=${encodeURIComponent(String(attribute))}`
  if (klass) {
    queryArgs += `&class=${encodeURIComponent(String(klass))}`
  } else {
    if (!id) {
      throw new Error(
        '`uniqueOrSelf` validator requires either parent.id (id) or class to be provided, but found neither.',
      )
    }
    queryArgs += `&id=${encodeURIComponent(id)}`
  }

  const url = getHost().createUrl({ path: '/validators/uniqueness', subdomain: 'api' })
  const response = await Fetch.get(`${url}${queryArgs}`)

  const json: UniqueOrSelfValidationResponse = await response.json()
  if (process.env.NODE_ENV !== 'production') {
    log.debug('value', value, 'server response:', json)
  }
  return json.valid
}
