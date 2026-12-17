// @vitest-environment jsdom

import { Logger } from '@alienfast/logger'
import { renderHook } from '@testing-library/react'
import dayjs from 'dayjs'
import { afterEach, describe, expect, it } from 'vitest'
import { useDateFormatHelpers } from './useDateFormatHelpers.ts'

const log = Logger.get('useDateFormatHelpersTest')

const ORIGINAL_TZ = process.env.TZ

afterEach(() => {
  if (ORIGINAL_TZ === undefined) delete process.env.TZ
  else process.env.TZ = ORIGINAL_TZ
})

describe('useDateFormatHelpers — dateOnly parse', () => {
  it('parses the picked calendar day at the hook seam, not just inside the toDateOnly helper it wraps', () => {
    // A positive UTC offset is where toISOString() shifts the day — the seam this covers is the hook's own
    // dateOnly branch, which toDateOnly.test.ts (driving toDateOnly() directly) cannot reach.
    process.env.TZ = 'Asia/Tokyo'
    const { result } = renderHook(() => useDateFormatHelpers({ dateOnly: true, log }))

    expect(result.current.parse(dayjs('2025-12-10'), 'payoutDate')).toBe('2025-12-10')
  })
})

describe('useDateFormatHelpers — dateOnly format defaultNow guard', () => {
  it('does not default an empty string — the shape react-final-form hands format() for a null field value', () => {
    const { result } = renderHook(() =>
      useDateFormatHelpers({ dateOnly: true, defaultNow: true, log }),
    )

    expect(result.current.format('', 'payoutDate')).toBeNull()
  })

  it('still defaults a genuine null/undefined value to today', () => {
    const { result } = renderHook(() =>
      useDateFormatHelpers({ dateOnly: true, defaultNow: true, log }),
    )
    const today = dayjs().format('YYYY-MM-DD')

    expect(result.current.format(null as unknown as string, 'payoutDate')).toBe(today)
    expect(result.current.format(undefined as unknown as string, 'payoutDate')).toBe(today)
  })

  it('does not default a malformed value', () => {
    const { result } = renderHook(() =>
      useDateFormatHelpers({ dateOnly: true, defaultNow: true, log }),
    )

    expect(result.current.format('not a date', 'payoutDate')).toBeNull()
  })

  it('round-trips a well-formed value regardless of defaultNow', () => {
    const { result } = renderHook(() =>
      useDateFormatHelpers({ dateOnly: true, defaultNow: true, log }),
    )

    expect(result.current.format('2025-12-10', 'payoutDate')).toBe('2025-12-10')
  })
})
