import dayjs from 'dayjs'
import { afterEach, describe, expect, it } from 'vitest'

import { toDateOnly } from './toDateOnly.ts'
import { restoreTimeZone, withTimeZone } from './withTimeZone.ts'

// A positive UTC offset is where the old `toISOString()` behavior moved the day, so the sweep has to reach one.
const ZONES = ['UTC', 'Asia/Tokyo', 'Europe/Berlin', 'America/New_York']

afterEach(() => {
  restoreTimeZone()
})

describe('toDateOnly', () => {
  it('process.env.TZ actually moves the local calendar day here', () => {
    // Everything below is vacuous if the runtime ignores TZ, and this runs under vitest's module wrapper rather than
    // the bare `node -e` where the lever was first measured — so prove it moves before relying on it.
    const instant = '2025-12-10T23:30:00Z'
    withTimeZone('UTC', () => {
      expect(dayjs(instant).format('YYYY-MM-DD HH:mm')).toBe('2025-12-10 23:30')
    })
    withTimeZone('Asia/Tokyo', () => {
      expect(dayjs(instant).format('YYYY-MM-DD HH:mm')).toBe('2025-12-11 08:30')
    })
  })

  it.each(ZONES)('returns the picked calendar day at %s', (tz) => {
    withTimeZone(tz, () => {
      // A Dayjs is what MUI X hands the field on edit; a string is what a server-seeded model carries.
      expect(toDateOnly(dayjs('2025-12-10'))).toBe('2025-12-10')
      expect(toDateOnly('2025-12-10')).toBe('2025-12-10')
    })
  })

  it.each(ZONES)(
    'matches the picked day whether or not toISOString() would have shifted it at %s',
    (tz) => {
      withTimeZone(tz, () => {
        const picked = dayjs('2025-12-10')
        // Pins WHY .format is required: at UTC+9 the instant serializes as 2025-12-09, a day before the one on screen.
        const shifted = picked.toISOString().slice(0, 10)
        const expectedShift = dayjs('2025-12-10').utcOffset() > 0
        expect(shifted === '2025-12-10').toBe(!expectedShift)
        expect(toDateOnly(picked)).toBe('2025-12-10')
      })
    },
  )

  it('maps empty input to null', () => {
    expect(toDateOnly(null)).toBeNull()
    expect(toDateOnly(undefined)).toBeNull()
    expect(toDateOnly('')).toBeNull()
  })

  it('maps an unparseable value to null, matching the isValid() guard it replaced', () => {
    expect(toDateOnly('not a date')).toBeNull()
    expect(toDateOnly(dayjs('not a date'))).toBeNull()
  })
})
