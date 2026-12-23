import dayjs from 'dayjs'
import duration from 'dayjs/plugin/duration.js'
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter.js'
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore.js'
import localizedFormat from 'dayjs/plugin/localizedFormat.js'
import relativeTime from 'dayjs/plugin/relativeTime.js'
import utc from 'dayjs/plugin/utc.js'

/**
 * Initialize dayjs with required plugins.
 * Must be called once at app startup before using asUTC or other dayjs features.
 */
export function initializeDayjs() {
  dayjs.extend(duration)
  dayjs.extend(isSameOrAfter)
  dayjs.extend(isSameOrBefore)
  dayjs.extend(utc)
  dayjs.extend(localizedFormat)
  dayjs.extend(relativeTime)
}

// "2 hours ago" / "in 3 days". Needs `initializeDayjs()` to have run — the relativeTime plugin is what defines
// `.fromNow()`, so a test calling this must run it too.
export function toRelativeTime(s: string | null | undefined): string | null {
  if (!s) {
    return null
  }
  return dayjs(s).fromNow()
}

export function asUTC(dateString?: string | number | Date) {
  return dateString ? dayjs.utc(dateString) : dayjs()
}

// default returns m/d/yyyy
export function toLocaleDate(s: string | null | undefined, options: object = {}) {
  if (!s) {
    return ''
  }
  return new Date(s).toLocaleDateString('en-US', options)
}

// returns m/d/yyyy (or `options` own format) on the UTC calendar day; `options` cannot override the zone
export function toUtcDate(s: string | null | undefined, options: object = {}) {
  return toLocaleDate(s, { ...options, timeZone: 'UTC' })
}

export function toLocaleDateWithTime(s: string | null | undefined) {
  if (!s) {
    return ''
  }
  const options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
    year: '2-digit',
  }
  return new Date(s).toLocaleDateString('en-US', options)
}

// returns like Tues, Feb 08, 2017, 8:22:29 AM
export function toLocaleDateTime(s: string | null | undefined) {
  if (!s) {
    return null
  }

  const options = {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: 'short',
    second: '2-digit',
    timeZoneName: 'short',
    weekday: 'short',
    year: 'numeric',
  }
  return toLocaleDate(s, options)
}

// Some ICU versions separate the time from AM/PM with U+202F, which breaks plain-text comparison and fonts without that glyph. The ICU measured here prints
// U+0020, so the test supplies each variant, U+00A0 included.
const SPACE_VARIANTS = /[\u202F\u00A0]/g

/** `text` with every narrow or no-break space turned into a plain space. */
export const plainSpaces = (text: string): string => text.replace(SPACE_VARIANTS, ' ')

// returns like 10:52 AM, in the viewer's zone; the zone itself is `timeZoneLabel`'s, shown once
export function toTimeOfDay(s: string | null | undefined) {
  if (!s) {
    return null
  }

  return plainSpaces(
    new Date(s).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
  )
}

// returns like Oct 28, 2026, in the viewer's zone
export function toShortDate(s: string | null | undefined) {
  if (!s) {
    return null
  }

  return toLocaleDate(s, { day: 'numeric', month: 'short', year: 'numeric' })
}

// whether two instants fall on the same calendar day in the viewer's zone; false when either is absent
export function isSameLocalDay(a: string | null | undefined, b: string | null | undefined) {
  if (!a || !b) {
    return false
  }
  const first = new Date(a)
  const second = new Date(b)
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  )
}

// returns like Sep 29, in the viewer's zone, or Sep 29, 2025 when the year is not `now`'s, so a listing that spans years never shows two years' days alike
export function toCompactDate(s: string | null | undefined, now: Date = new Date()) {
  if (!s) {
    return null
  }

  const sameYear = new Date(s).getFullYear() === now.getFullYear()
  return toLocaleDate(s, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
}

function zoneNamePart(timeZoneName: 'short' | 'shortGeneric'): string | undefined {
  return new Intl.DateTimeFormat('en-US', { timeZoneName })
    .formatToParts(new Date())
    .find((part) => part.type === 'timeZoneName')?.value
}

// returns like CT, the viewer's zone named without daylight saving, so one label stays true for times on both sides of a clock change. Outside the US zones the
// generic name is a phrase ("Germany Time") or an offset ("GMT+0"), so the zone's short name at this instant stands in (GMT+2, UTC), which holds the offset
// of the day it was read
export function timeZoneLabel(): string {
  const generic = zoneNamePart('shortGeneric')
  if (generic !== undefined && /^[A-Z]{1,5}$/.test(generic)) {
    return generic
  }
  return zoneNamePart('short') ?? ''
}
