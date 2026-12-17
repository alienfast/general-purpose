import { getCountryCallingCode, parsePhoneNumberFromString } from 'libphonenumber-js'

/**
 * Format a stored phone number (typically E.164) for display: national format when it shares the default country's
 * calling code ("+12125550123" → "(212) 555-0123"), international otherwise ("+639171234567" → "+63 917 123 4567").
 * National format drops the country code, so a foreign number would otherwise read as a malformed domestic one.
 * Keyed on the calling code rather than the country so the rest of +1 (Canada, the Caribbean) stays in the familiar form.
 *
 * Returns the input unchanged when it cannot be parsed, and an empty string
 * for null/undefined/empty input so call sites can render directly.
 */
export function formatPhone(value: string | null | undefined, defaultCountry: 'US' = 'US'): string {
  if (!value) return ''
  const parsed = parsePhoneNumberFromString(value, defaultCountry)
  if (!parsed) return value
  return parsed.countryCallingCode === getCountryCallingCode(defaultCountry)
    ? parsed.formatNational()
    : parsed.formatInternational()
}
