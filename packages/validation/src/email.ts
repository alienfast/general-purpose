import { Logger } from '@alienfast/logger'
import { addMethod, type Maybe, string } from 'yup'

// Augment with this custom validator
declare module 'yup' {
  interface StringSchema {
    email(): this
  }
}

const log = Logger.get('email')

// Narrower than RFC 5322 on purpose: a quoted local part may legally contain , and ; — the separators a mail transport splits on — so that form and the
// IP-literal domain are refused. \p{Cf} refuses characters that render as nothing. A server check must accept everything accepted here, or a form validates
// clean and then fails on submit.
const EMAIL_REGX =
  /^([^<>()[\]\\.,;:\s@"\p{Cf}]+(\.[^<>()[\]\\.,;:\s@"\p{Cf}]+)*)@(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,})$/u

// Control and lone-surrogate characters are rejected outright: a lone surrogate does not survive JSON encoding, so it would fail the request with no field error.
const CONTROL_CATEGORY = /\p{Cc}/u
const LONE_SURROGATE_CATEGORY = /\p{Cs}/u
const FORBIDDEN_CATEGORIES = new RegExp(
  `[${CONTROL_CATEGORY.source}${LONE_SURROGATE_CATEGORY.source}]`,
  'u',
)
const FORMAT_CATEGORY = /\p{Cf}/u

// RFC 5321's 64-octet local part and 254-octet path.
const MAX_OCTETS = 254
const MAX_LOCAL_OCTETS = 64

const encoder = new TextEncoder()
const octets = (value: string): number => encoder.encode(value).length

// NUL, TAB, LF, VT, FF, CR, SPACE. Deliberately NOT String.prototype.trim(), which also removes NBSP, BOM and the Unicode space separators: a server that strips
// only ASCII padding would reject an address accepted here with one of those around it.
const STRIPPED = [0, 9, 10, 11, 12, 13, 32].map((code) => String.fromCharCode(code))

const stripAscii = (value: string): string => {
  let start = 0
  let end = value.length
  while (start < end && STRIPPED.includes(value.charAt(start))) start += 1
  while (end > start && STRIPPED.includes(value.charAt(end - 1))) end -= 1
  return value.slice(start, end)
}

/**
 * Exported so the accept-set can be pinned directly: the yup method below short-circuits on `initialValue`, which makes it unsuitable for testing the format
 * rules.
 */
export const isValidEmail = (value: string): boolean => {
  if (FORBIDDEN_CATEGORIES.test(value)) {
    return false
  }
  if (octets(value) > MAX_OCTETS) {
    return false
  }

  const stripped = stripAscii(value)
  return octets(stripped.split('@')[0] ?? '') <= MAX_LOCAL_OCTETS && EMAIL_REGX.test(stripped)
}

/**
 * Whether the ONLY thing wrong with `value` is a character that renders as nothing. A rejection for any OTHER reason (a separator, the wrong @ count, an
 * over-length local part, a lone surrogate) stays in the ordinary bucket rather than claiming the invisible-character message.
 */
export const isEmailRejectionInvisible = (value: string): boolean => {
  // Re-checks rather than short-circuiting: a value ALSO malformed for an unrelated reason (a second recipient, a bad TLD) keeps the ordinary message, because
  // retyping it would not make it valid.
  if (CONTROL_CATEGORY.test(value)) {
    return isValidEmail(value.replace(/\p{Cc}/gu, ''))
  }
  if (LONE_SURROGATE_CATEGORY.test(value)) {
    return false
  }
  if (octets(value) > MAX_OCTETS) {
    return false
  }

  const stripped = stripAscii(value)
  if (octets(stripped.split('@')[0] ?? '') > MAX_LOCAL_OCTETS) {
    return false
  }
  if (EMAIL_REGX.test(stripped)) {
    return false
  }
  return FORMAT_CATEGORY.test(stripped) && EMAIL_REGX.test(stripped.replace(/\p{Cf}/gu, ''))
}

/**
 * @see https://github.com/jquense/yup/issues/507
 */
addMethod(string, 'email', function (this, message: string) {
  return this.test({
    exclusive: true,
    message: message || 'invalidEmail', // message || I18n key
    name: 'email',
    test(value: Maybe<string>) {
      // The string factory is `createString().trim()` (base/yup.ts), and yup runs transforms before tests, so `value` has already been trimmed by JS rules a
      // server need not share. A form submits the raw string (Validators discards yup's cast), so the raw string is what is worth validating.
      const raw = typeof this.originalValue === 'string' ? this.originalValue : value
      if (!raw || raw.length === 0) {
        return true
      }

      const { context } = this.options
      if (!context) {
        throw new Error('yup context is required with the `initialValue` set.')
      }

      // assume that the initialValue is valid and avoid incessant re-checking if it is unchanged
      if (raw === (context as any).initialValue) {
        return true
      }

      const result = isValidEmail(raw)
      if (process.env.NODE_ENV !== 'production') {
        log.debug('valid?', result)
      }
      if (result) {
        return true
      }
      return isEmailRejectionInvisible(raw)
        ? this.createError({ message: 'invalidEmailInvisible' })
        : false
    },
  })
})
