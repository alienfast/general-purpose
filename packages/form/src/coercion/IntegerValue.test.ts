import { describe, expect, it } from 'vitest'

import { IntegerValue } from './IntegerValue.ts'

describe('IntegerValue', () => {
  describe('parse', () => {
    it('should parse valid string numbers to integers', () => {
      expect(IntegerValue.parse('123', 'test')).toBe(123)
      expect(IntegerValue.parse('0', 'test')).toBe(0)
      expect(IntegerValue.parse('-456', 'test')).toBe(-456)
    })

    it('should handle null input', () => {
      expect(IntegerValue.parse(null, 'test')).toBeNull()
    })

    it('should handle empty string input', () => {
      expect(IntegerValue.parse('', 'test')).toBeNull()
    })

    it('should parse partial numbers', () => {
      expect(IntegerValue.parse('123abc', 'test')).toBe(123)
      expect(IntegerValue.parse('12.34', 'test')).toBe(12)
    })
  })

  describe('format', () => {
    it('should format numbers to strings', () => {
      expect(IntegerValue.format(123, 'test')).toBe('123')
      expect(IntegerValue.format(0, 'test')).toBe('0')
      expect(IntegerValue.format(-456, 'test')).toBe('-456')
    })

    it('should handle null values', () => {
      expect(IntegerValue.format(null, 'test')).toBe('')
    })

    it('should handle undefined values', () => {
      expect(IntegerValue.format(undefined as any, 'test')).toBe('')
    })

    it('should handle numeric strings from Final Form anomaly', () => {
      expect(IntegerValue.format('123' as any, 'test')).toBe('123')
      expect(IntegerValue.format('0' as any, 'test')).toBe('0')
      expect(IntegerValue.format('-456' as any, 'test')).toBe('-456')
    })

    it('should handle empty string from Final Form anomaly', () => {
      // '', not null — an empty input must stay a controlled empty string, same as null/undefined above.
      expect(IntegerValue.format('' as any, 'test')).toBe('')
    })

    it('should throw error for non-numeric strings', () => {
      expect(() => IntegerValue.format('abc' as any, 'test')).toThrow(
        'The value provided for field test was a non-numeric string "abc" - expected number or numeric string.',
      )
      expect(() => IntegerValue.format('123abc' as any, 'test')).toThrow(
        'The value provided for field test was a non-numeric string "123abc" - expected number or numeric string.',
      )
    })

    it('should throw error for non-number, non-string types', () => {
      expect(() => IntegerValue.format({} as any, 'test')).toThrow(
        'The value provided for field test was a object - expected number.',
      )
      expect(() => IntegerValue.format([] as any, 'test')).toThrow(
        'The value provided for field test was a object - expected number.',
      )
      expect(() => IntegerValue.format(true as any, 'test')).toThrow(
        'The value provided for field test was a boolean - expected number.',
      )
    })
  })
})
