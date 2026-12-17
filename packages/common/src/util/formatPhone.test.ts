import { describe, expect, it } from 'vitest'

import { formatPhone } from './formatPhone.ts'

describe('formatPhone', () => {
  it.each([
    ['+12125550123', '(212) 555-0123'],
    ['2125550123', '(212) 555-0123'],
    ['+14165550123', '(416) 555-0123'],
    ['+639171234567', '+63 917 123 4567'],
    ['+442071838750', '+44 20 7183 8750'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatPhone(value)).toBe(expected)
  })

  it.each([null, undefined, ''])('renders %j as an empty string', (value) => {
    expect(formatPhone(value)).toBe('')
  })

  it('returns an unparseable value unchanged', () => {
    expect(formatPhone('not a phone')).toBe('not a phone')
  })
})
