import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import { afterEach, describe, expect, it } from 'vitest'

import { toDateOnly } from './toDateOnly.ts'
import { toDateOnlySeed } from './toDateOnlySeed.ts'
import { restoreTimeZone, withTimeZone } from './withTimeZone.ts'

// A host extends dayjs with this at startup; a node test does not, and the UTC-mode arm below needs `dayjs.utc`.
// Additive and idempotent — it grants a new constructor without changing how the default one parses or formats — so
// the string branch's reason for extracting rather than calling `dayjs.utc(v)` is unaffected by it being on here.
dayjs.extend(utc)

// A sweep covering both a positive and a negative UTC offset, plus UTC itself.
const ZONES = ['UTC', 'Asia/Tokyo', 'Europe/Berlin', 'America/Chicago']

afterEach(() => {
  restoreTimeZone()
})

describe('toDateOnlySeed', () => {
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

  it.each(ZONES)('extracts the leading day at %s regardless of the seed time-of-day', (tz) => {
    withTimeZone(tz, () => {
      expect(toDateOnlySeed('2026-06-30T00:00:00Z')).toBe('2026-06-30')
      expect(toDateOnlySeed('2026-06-30T23:59:59Z')).toBe('2026-06-30')
    })
  })

  it.each(ZONES)(
    'diverges from the naive toDateOnly at the two cells where the local-calendar conversion shifts the day at %s',
    (tz) => {
      withTimeZone(tz, () => {
        const midnightSeed = '2026-06-30T00:00:00Z'
        const endOfDaySeed = '2026-06-30T23:59:59Z'
        // Measured: the naive local-calendar conversion returns '2026-06-29' for the midnight seed at
        // America/Chicago and '2026-07-01' for the end-of-day seed at Asia/Tokyo — it breaks in BOTH directions
        // depending on the stored time-of-day, which is why the sibling extraction-based function exists.
        if (tz === 'America/Chicago') {
          expect(toDateOnly(midnightSeed)).toBe('2026-06-29')
          expect(toDateOnly(midnightSeed)).not.toBe(toDateOnlySeed(midnightSeed))
        }
        if (tz === 'Asia/Tokyo') {
          expect(toDateOnly(endOfDaySeed)).toBe('2026-07-01')
          expect(toDateOnly(endOfDaySeed)).not.toBe(toDateOnlySeed(endOfDaySeed))
        }
        expect(toDateOnlySeed(midnightSeed)).toBe('2026-06-30')
        expect(toDateOnlySeed(endOfDaySeed)).toBe('2026-06-30')
      })
    },
  )

  it.each(ZONES)(
    'admits a leading day only where a T or the end of the string follows, at %s',
    (tz) => {
      withTimeZone(tz, () => {
        // Both alternatives the lookahead admits, plus one it must not: '2026-06-30Z' is a bare-Z instant with no T,
        // so it has to reach the fallback rather than be read as a day the server already decided. This reddens when
        // the lookahead is dropped; NOT when it is narrowed to `(?=T)`, because dayjs parses a well-formed date-only
        // string as local midnight and formats it back unchanged in every zone — the `$` alternative's only
        // observable effect is the malformed-input arm below, which is what pins it.
        expect(toDateOnlySeed('2026-06-30T00:00:00Z')).toBe('2026-06-30')
        expect(toDateOnlySeed('2026-06-30')).toBe('2026-06-30')
        expect(toDateOnlySeed('2026-06-30Z')).toBe(toDateOnly('2026-06-30Z'))
      })
    },
  )

  it('extracts a malformed calendar day rather than renormalizing or nulling it', () => {
    // The extraction's one divergence from the fallback on an input the lookahead admits, and so the arm that pins
    // the `$` alternative: narrowing the lookahead to `(?=T)` sends the last two to the fallback, which answers
    // '2026-03-02' and '2027-01-01'. Unreachable from an ISO-8601 string — pinned so a later "just use
    // toDateOnly" simplification has to argue for silently moving a malformed day instead of returning it.
    expect(toDateOnlySeed('2026-02-30T00:00:00Z')).toBe('2026-02-30')
    expect(toDateOnlySeed('2026-13-01T00:00:00Z')).toBe('2026-13-01')
    expect(toDateOnlySeed('2026-02-30')).toBe('2026-02-30')
    expect(toDateOnlySeed('2026-13-01')).toBe('2026-13-01')
    expect(toDateOnly('2026-02-30')).toBe('2026-03-02')
    expect(toDateOnly('2026-13-01')).toBe('2027-01-01')
  })

  it.each(ZONES)(
    'sends a lowercase t and a space-separated UTC shape to the fallback, at %s',
    (tz) => {
      withTimeZone(tz, () => {
        // Neither spelling is admitted, so both are reinterpreted through the local calendar — the shift the fast path
        // exists to prevent. Asserted as the expected day per zone rather than as agreement with the fallback, so the
        // arm records WHAT the fall-through costs: widening the lookahead to accept either would flip the two
        // positive-offset zones to '2026-06-30'.
        const shifted = tz === 'Asia/Tokyo' || tz === 'Europe/Berlin' ? '2026-07-01' : '2026-06-30'
        expect(toDateOnlySeed('2026-06-30t23:59:59Z')).toBe(shifted)
        expect(toDateOnlySeed('2026-06-30 23:59:59 UTC')).toBe(shifted)
      })
    },
  )

  it('lands the bare-Z fallback on a different day than extraction would, at a negative offset', () => {
    withTimeZone('America/Chicago', () => {
      // The expected value, not just agreement with the fallback — an equivalence arm alone is satisfied when both
      // sides extract. Measured: dropping the lookahead answers '2026-06-30' here instead.
      expect(toDateOnlySeed('2026-06-30Z')).toBe('2026-06-29')
    })
  })

  it.each(ZONES)('reads a Date by its UTC day rather than its local one, at %s', (tz) => {
    withTimeZone(tz, () => {
      // The end of a UTC day, as a grid cell editor writes back. At Asia/Tokyo a local-calendar read of this same
      // instant answers '2026-07-01', so the branch cannot go through .format().
      expect(toDateOnlySeed(new Date('2026-06-30T23:59:59Z'))).toBe('2026-06-30')
      if (tz === 'Asia/Tokyo') {
        expect(toDateOnly(dayjs(new Date('2026-06-30T23:59:59Z')))).toBe('2026-07-01')
      }
    })
  })

  it.each(ZONES)('formats a Dayjs by the calendar day it carries, at %s', (tz) => {
    withTimeZone(tz, () => {
      // A Dayjs is a PICKED day — the one on screen — so its own calendar fields are the answer, unlike the string
      // branch where the server decided the day and re-projecting it would move it.
      expect(toDateOnlySeed(dayjs('2026-06-30'))).toBe('2026-06-30')
      // A UTC-mode value, as a caller that has already normalized to UTC passes. Measured behavior-neutral against `toDateOnly` on the pinned dayjs,
      // because its `dayjs(value)` clone preserves the internal utc flag — so this does NOT redden if the branch is
      // deleted. It pins the CONTRACT, and reddens on an upgrade that stops preserving that flag.
      expect(toDateOnlySeed(dayjs.utc('2026-06-30T23:59:59Z'))).toBe('2026-06-30')
    })
  })

  it('maps empty input to null', () => {
    expect(toDateOnlySeed(null)).toBeNull()
    expect(toDateOnlySeed(undefined)).toBeNull()
    expect(toDateOnlySeed('')).toBeNull()
  })

  it('maps an invalid Date or Dayjs to null rather than to an Invalid Date string', () => {
    expect(toDateOnlySeed(new Date('not a date'))).toBeNull()
    expect(toDateOnlySeed(dayjs('not a date'))).toBeNull()
  })

  it('passes an already date-only string through unchanged', () => {
    expect(toDateOnlySeed('2025-12-10')).toBe('2025-12-10')
  })

  it('falls back to toDateOnly for a value with no leading ISO-8601 date', () => {
    expect(toDateOnlySeed('not a date')).toBeNull()
  })
})
