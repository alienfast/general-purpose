import { FORM_ERROR } from 'final-form'
import { describe, expect, it } from 'vitest'

import { unmappedSubmitErrors } from './unmappedSubmitErrors.ts'

describe('unmappedSubmitErrors', () => {
  it('returns nothing without submit errors', () => {
    expect(unmappedSubmitErrors(undefined, ['email'])).toEqual([])
    expect(unmappedSubmitErrors({}, ['email'])).toEqual([])
  })

  it('shows the form-level error alone', () => {
    expect(
      unmappedSubmitErrors({ [FORM_ERROR]: 'The save was refused', other: 'x' }, ['email']),
    ).toEqual(['The save was refused'])
  })

  describe('a flat key', () => {
    it('is skipped when a field is registered for it', () => {
      expect(unmappedSubmitErrors({ email: 'is invalid' }, ['email'])).toEqual([])
    })

    it('comes out as its message when no field is registered for it', () => {
      expect(unmappedSubmitErrors({ extra_label: 'is too long' }, ['email'])).toEqual([
        'is too long',
      ])
    })
  })

  describe('a nested key', () => {
    const registered = ['rows[0].name', 'rows[1].name', 'rows[1].amount']

    it('is skipped when every leaf belongs to a registered field', () => {
      expect(
        unmappedSubmitErrors(
          { rows: [undefined, { amount: 'is bad', name: 'is not allowed' }] },
          registered,
        ),
      ).toEqual([])
    })

    it('yields only the leaves no registered field shows', () => {
      expect(
        unmappedSubmitErrors(
          { rows: [{ source: 'is not a valid source' }, { name: 'is not allowed' }] },
          registered,
        ),
      ).toEqual(['is not a valid source'])
    })

    it('yields a string for a leaf under an object key no field is registered for', () => {
      expect(unmappedSubmitErrors({ note: { text: 'is too long' } }, registered)).toEqual([
        'is too long',
      ])
    })

    it('reads a sparse array by position, holes included', () => {
      // biome-ignore lint/suspicious/noSparseArray: a hole is the input class under test
      const sparse = [, { name: 'is not allowed' }, , { source: 'is bad' }]
      expect(unmappedSubmitErrors({ rows: sparse }, registered)).toEqual(['is bad'])
    })

    it('ignores null and undefined leaves', () => {
      expect(
        unmappedSubmitErrors(
          { other: undefined, rows: [null, { name: null, source: undefined }], title: null },
          registered,
        ),
      ).toEqual([])
    })
  })
})
