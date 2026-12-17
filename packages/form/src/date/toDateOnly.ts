/**
 * Normalizes any dayjs-parseable value to the calendar day it names, as 'YYYY-MM-DD'.
 *
 * `.format()` reads the local calendar fields; `toISOString()` and `dayjs.utc()` convert the instant instead, so a
 * local midnight at any positive UTC offset serializes as the previous day. A plain function rather than a hook
 * so a node test can drive it across offsets with no React renderer.
 */
import dayjs, { type Dayjs } from 'dayjs'

export const DATE_ONLY_FORMAT = 'YYYY-MM-DD'

export const toDateOnly = (value: Dayjs | string | null | undefined): string | null => {
  if (!value) return null
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format(DATE_ONLY_FORMAT) : null
}
