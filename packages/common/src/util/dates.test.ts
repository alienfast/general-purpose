import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  initializeDayjs,
  isSameLocalDay,
  timeZoneLabel,
  toCompactDate,
  toLocaleDate,
  toRelativeTime,
  toShortDate,
  toTimeOfDay,
  toUtcDate,
} from './dates.ts'

// Midnight 9/9 US Eastern, which is 11 PM on 9/8 in Central time.
const EASTERN_MIDNIGHT = '2026-09-09T04:00:00Z'
// A date-only picker's write, stored as UTC midnight.
const UTC_MIDNIGHT = '2026-09-09T00:00:00Z'
// The "now" the compact date reads its current year from, pinned so the suite does not age.
const IN_2026 = new Date('2026-06-01T12:00:00Z')

describe('toUtcDate', () => {
  it('formats the UTC calendar day whatever the instant’s offset', () => {
    expect(toUtcDate(EASTERN_MIDNIGHT)).toBe('9/9/2026')
    expect(toUtcDate(UTC_MIDNIGHT)).toBe('9/9/2026')
  })

  it('applies the caller’s formatting options', () => {
    expect(toUtcDate(EASTERN_MIDNIGHT, { day: 'numeric', month: 'long', year: 'numeric' })).toBe(
      'September 9, 2026',
    )
  })

  it('does not let options move the zone off UTC', () => {
    expect(toUtcDate(EASTERN_MIDNIGHT, { timeZone: 'America/Chicago' })).toBe('9/9/2026')
    // The local-time formatter is what read this instant as 9/8 for a Central viewer.
    expect(toLocaleDate(EASTERN_MIDNIGHT, { timeZone: 'America/Chicago' })).toBe('9/8/2026')
  })

  it('returns an empty string for an absent value', () => {
    expect(toUtcDate(null)).toBe('')
    expect(toUtcDate(undefined, { month: 'long' })).toBe('')
  })
})

describe('toRelativeTime', () => {
  // The relativeTime plugin is installed by initializeDayjs(), which a host runs at startup; a test never does,
  // so without this `.fromNow()` is undefined rather than merely unformatted.
  beforeAll(() => {
    initializeDayjs()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders how long ago an instant was', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-09-09T06:00:00Z'))
    expect(toRelativeTime('2026-09-09T04:00:00Z')).toBe('2 hours ago')
    expect(toRelativeTime('2026-09-04T06:00:00Z')).toBe('5 days ago')
  })

  it('returns null for an absent value', () => {
    expect(toRelativeTime(null)).toBeNull()
    expect(toRelativeTime(undefined)).toBeNull()
  })
})

const runnerZone = process.env.TZ

afterAll(() => {
  if (runnerZone === undefined) {
    delete process.env.TZ
  } else {
    process.env.TZ = runnerZone
  }
})

describe('toTimeOfDay', () => {
  it('prints a plain space before AM/PM whichever space the runtime’s ICU uses', () => {
    // This runtime's own ICU decides which space it prints, so the arm supplies each variant rather than relying on it.
    for (const space of [String.fromCodePoint(0x202f), String.fromCodePoint(0xa0)]) {
      const spy = vi.spyOn(Date.prototype, 'toLocaleTimeString').mockReturnValue(`9:00${space}AM`)
      try {
        expect(toTimeOfDay('2026-10-28T15:00:00Z')).toBe('9:00 AM')
      } finally {
        spy.mockRestore()
      }
    }
  })

  it('reads the time with no zone, in the viewer’s zone', () => {
    process.env.TZ = 'America/Chicago'
    expect(toTimeOfDay('2026-10-28T15:52:00Z')).toBe('10:52 AM')
    expect(toTimeOfDay('2026-09-29T13:57:36Z')).toBe('8:57 AM')
    process.env.TZ = 'America/New_York'
    expect(toTimeOfDay('2026-10-28T15:52:00Z')).toBe('11:52 AM')
    process.env.TZ = 'Asia/Tokyo'
    expect(toTimeOfDay('2026-09-29T13:57:36Z')).toBe('10:57 PM')
  })

  it('returns null for an absent value', () => {
    expect(toTimeOfDay(null)).toBeNull()
    expect(toTimeOfDay(undefined)).toBeNull()
    expect(toTimeOfDay('')).toBeNull()
  })
})

describe('toShortDate', () => {
  it('reads the calendar day in the viewer’s zone', () => {
    process.env.TZ = 'America/Chicago'
    expect(toShortDate('2026-10-28T15:52:00Z')).toBe('Oct 28, 2026')
    // Half past midnight UTC is still the evening before in Chicago.
    expect(toShortDate('2026-10-29T00:30:00Z')).toBe('Oct 28, 2026')
  })

  it('returns null for an absent value', () => {
    expect(toShortDate(undefined)).toBeNull()
  })
})

describe('isSameLocalDay', () => {
  it('compares calendar days in the viewer’s zone, not in UTC', () => {
    process.env.TZ = 'America/Chicago'
    // 23:30 and 00:30 UTC are 6:30 PM and 7:30 PM the same Chicago day, but different UTC days.
    expect(isSameLocalDay('2026-10-28T23:30:00Z', '2026-10-29T00:30:00Z')).toBe(true)
    expect(isSameLocalDay('2026-10-29T04:30:00Z', '2026-10-29T06:30:00Z')).toBe(false)
  })

  it('is false when either side is absent', () => {
    expect(isSameLocalDay(null, '2026-10-28T23:30:00Z')).toBe(false)
    expect(isSameLocalDay('2026-10-28T23:30:00Z', undefined)).toBe(false)
  })
})

describe('toCompactDate', () => {
  it('reads the month and day in the viewer’s zone', () => {
    process.env.TZ = 'America/Chicago'
    expect(toCompactDate('2026-09-29T13:57:36Z', IN_2026)).toBe('Sep 29')
    // Far enough east, 13:57Z is still Sep 29 at a different clock time, and a later instant crosses midnight into Sep 30.
    process.env.TZ = 'Asia/Tokyo'
    expect(toCompactDate('2026-09-29T13:57:36Z', IN_2026)).toBe('Sep 29')
    expect(toCompactDate('2026-09-29T16:57:36Z', IN_2026)).toBe('Sep 30')
  })

  it('adds the year to a date outside the current one, so another year’s day never reads as this year’s', () => {
    process.env.TZ = 'America/Chicago'
    expect(toCompactDate('2025-10-24T18:00:00Z', IN_2026)).toBe('Oct 24, 2025')
    expect(toCompactDate('2026-10-24T18:00:00Z', IN_2026)).toBe('Oct 24')
    expect(toCompactDate('2027-10-24T18:00:00Z', IN_2026)).toBe('Oct 24, 2027')
  })

  it('takes the year from the viewer’s zone on both sides, so a New Year’s instant is read where the viewer is', () => {
    // 2026-01-01T03:00Z is still 2025 in Chicago and already 2026 in Tokyo.
    process.env.TZ = 'America/Chicago'
    expect(toCompactDate('2026-01-01T03:00:00Z', IN_2026)).toBe('Dec 31, 2025')
    process.env.TZ = 'Asia/Tokyo'
    expect(toCompactDate('2026-01-01T03:00:00Z', IN_2026)).toBe('Jan 1')
  })

  it('defaults the current year to now', () => {
    process.env.TZ = 'America/Chicago'
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date('2025-06-01T18:00:00Z'))
      expect(toCompactDate('2025-10-24T18:00:00Z')).toBe('Oct 24')
      vi.setSystemTime(new Date('2026-06-01T18:00:00Z'))
      expect(toCompactDate('2025-10-24T18:00:00Z')).toBe('Oct 24, 2025')
    } finally {
      vi.useRealTimers()
    }
  })

  it('return null for an absent value', () => {
    expect(toCompactDate(null)).toBeNull()
    expect(toCompactDate(undefined)).toBeNull()
    expect(toCompactDate('')).toBeNull()
  })
})

describe('timeZoneLabel', () => {
  const at = (iso: string, zone: string) => {
    process.env.TZ = zone
    vi.setSystemTime(new Date(iso))
    return timeZoneLabel()
  }

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('names a US zone without daylight saving, so one label covers a January and a July time', () => {
    expect(at('2026-01-15T18:00:00Z', 'America/Chicago')).toBe('CT')
    expect(at('2026-07-15T18:00:00Z', 'America/Chicago')).toBe('CT')
    expect(at('2026-01-15T18:00:00Z', 'America/New_York')).toBe('ET')
    expect(at('2026-07-15T18:00:00Z', 'America/New_York')).toBe('ET')
  })

  it('falls back to the zone’s short name at this instant where the generic name is a phrase or an offset', () => {
    // The generic names here are "Germany Time" and "GMT+0", which read badly after "Times in".
    expect(at('2026-07-15T18:00:00Z', 'Europe/Berlin')).toBe('GMT+2')
    expect(at('2026-01-15T18:00:00Z', 'Europe/Berlin')).toBe('GMT+1')
    expect(at('2026-07-15T18:00:00Z', 'UTC')).toBe('UTC')
  })
})
