import { addMethod, type Maybe, string } from 'yup'

declare module 'yup' {
  interface StringSchema {
    bareDomain(message?: string): this
  }
}

// 1–253 characters of dot-separated LDH labels, each 1–63 long and neither
// starting nor ending with a hyphen, under a letters-only or punycode (xn--) TLD. It reads only lowercase, so the value is lowercased first.
const BARE_DOMAIN =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/

/** A domain as it is stored and compared: trimmed and lowercased. */
export const normalizeDomain = (value: string): string => value.trim().toLowerCase()

/**
 * Whether `value` is a bare domain once normalized. Only surrounding whitespace is forgiven: an inner space or zero-width character fails, even where a
 * server would strip and accept it, so the domain on screen is the domain submitted.
 */
export const isBareDomain = (value: string): boolean => BARE_DOMAIN.test(normalizeDomain(value))

addMethod(string, 'bareDomain', function (this, message?: string) {
  return this.test({
    exclusive: true,
    message: message || 'invalidBareDomain', // message || I18n key
    name: 'bareDomain',
    test(value: Maybe<string>) {
      // Presence is `.required()`'s to enforce.
      if (!value) {
        return true
      }
      return isBareDomain(value)
    },
  })
})
