/**
 * WHY: pins this validator's own libphonenumber predicate and its wiring to the shared `initialValue` short-circuit
 * (initialValueTest.test.ts owns the short-circuit matrix, including the whitespace arms).
 *
 * Kept separate from uniqueOrSelf.test.ts because localPhone has no network seam: it calls libphonenumber locally, so this file needs no
 * module mocks and adding them would only obscure that.
 *
 * The fixtures below are chosen so the assertion is OBSERVABLE: a padded value whose TRIMMED form still parsed would validate identically
 * with or without the short-circuit, pinning nothing. A bare 10-digit number is client-invalid even trimmed — the client calls
 * isValidNumber with no default country, where a server may apply one. The
 * `rejects a bare 10-digit number, padded or not` case below asserts that premise executably.
 */

import { describe, expect, it } from 'vitest'

import { string } from '../base/yup.ts'
import '../localPhone.ts'

const STORED_CLIENT_INVALID = '  2125550123  '
const VALID = '+1 212 555 0123'

const schema = string().phone()

// localPhone reads (context as any).initialValue unguarded, so a context is always supplied.
const validate = async (value: string, initialValue: string | undefined): Promise<boolean> =>
  schema.validate(value, { context: { initialValue } }).then(
    () => true,
    () => false,
  )

describe('string().phone() through the real schema', () => {
  describe('without a matching initialValue', () => {
    it('accepts a parseable number', async () => {
      expect(await validate(VALID, undefined)).toBe(true)
    })

    // The premise of the pinning test below: trimmed, this number does NOT parse client-side.
    it('rejects a bare 10-digit number, padded or not', async () => {
      expect(await validate('2125550123', undefined)).toBe(false)
      expect(await validate(STORED_CLIENT_INVALID, undefined)).toBe(false)
    })
  })

  describe('the unchanged-since-load short-circuit', () => {
    it('accepts a stored value the client alone would reject', async () => {
      expect(await validate(STORED_CLIENT_INVALID, STORED_CLIENT_INVALID)).toBe(true)
    })
  })
})
