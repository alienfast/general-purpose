/**
 * Converts a seed — a value whose calendar day was already decided elsewhere — to `'YYYY-MM-DD'` by reading the day
 * the value itself names, rather than re-projecting its instant through `toDateOnly`'s local-calendar `.format()`.
 * A picked value is the opposite case: a local-calendar day the user chose, which `toDateOnly` normalizes correctly.
 * One branch per input class, because each names its day somewhere different:
 *
 * - a string carrying a leading ISO-8601 date — what a server's ISO-8601 date and datetime fields return. Extracted
 *   rather than re-projected through `dayjs.utc(v)` so the answer never depends on a configured zone, and because
 *   the utc plugin is only present once the host has initialized dayjs, which a node test never does.
 *   The lookahead admits an uppercase `T` or the end of the string and nothing else, so a lowercase `t` (RFC 3339
 *   §5.6 permits it) and a space-separated `YYYY-MM-DD HH:MM:SS UTC` shape both fall through — measured, both then answer the NEXT day at
 *   Asia/Tokyo and Europe/Berlin.
 * - a `Date` — such as a grid cell editor writes back at the end of a UTC day, whose day is the UTC one; reading its
 *   local fields would advance it a day at any positive offset.
 * - a `Dayjs` — formatted in its OWN mode, so a UTC-mode value yields the UTC day. Measured behavior-neutral on the
 *   pinned dayjs, whose `dayjs(value)` clone preserves the undocumented internal utc flag `toDateOnly` would then
 *   read; kept so the answer does not depend on that flag surviving an upgrade.
 *
 * Anything else falls back to `toDateOnly`. That is the only path here that can shift a calendar day: it is
 * unreachable for an ISO-8601 string, and it exists so a date-like non-ISO string degrades to a best-effort
 * local day instead of to `null`.
 *
 * The extraction deliberately does no calendar validation, which is the only way it diverges from the fallback on a
 * well-formed date-only string: measured, `'2026-02-30'` and `'2026-13-01'` each extract to themselves where the
 * fallback renormalizes them to `'2026-03-02'` and `'2027-01-01'`. Both examples are quoted in the date-only form
 * because only that form answers the same in every zone — the fallback on the `T`-suffixed `'2026-02-30T00:00:00Z'`
 * is `'2026-03-02'` at UTC but `'2026-03-01'` at any negative offset. A well-formed server-supplied seed carries
 * neither, and handing a malformed day back to the server beats silently moving it.
 */
import dayjs, { type Dayjs } from 'dayjs'
import { DATE_ONLY_FORMAT, toDateOnly } from './toDateOnly.ts'

const LEADING_ISO_DATE = /^\d{4}-\d{2}-\d{2}(?=T|$)/

export const toDateOnlySeed = (value: Dayjs | Date | string | null | undefined): string | null => {
  if (typeof value === 'string') {
    const leadingDate = LEADING_ISO_DATE.exec(value)?.[0]
    if (leadingDate) return leadingDate
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10)
  }
  if (dayjs.isDayjs(value)) return value.isValid() ? value.format(DATE_ONLY_FORMAT) : null
  return toDateOnly(value)
}
