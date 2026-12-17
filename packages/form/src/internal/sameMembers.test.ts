import { describe, expect, it } from 'vitest'

import { sameMembers } from './sameMembers.ts'

describe('sameMembers', () => {
  it('equates the same members in the same order', () => {
    expect(sameMembers([1, 2, 3], [1, 2, 3])).toBe(true)
  })

  it('equates the same members in a different order', () => {
    expect(sameMembers(['a', 'b', 'c'], ['c', 'a', 'b'])).toBe(true)
  })

  it('collapses duplicates', () => {
    expect(sameMembers([1, 1, 2], [2, 1])).toBe(true)
  })

  it('separates differing members', () => {
    expect(sameMembers([1, 2], [1, 3])).toBe(false)
  })

  it('separates differing sizes', () => {
    expect(sameMembers([1], [1, 2])).toBe(false)
    expect(sameMembers([1, 2], [1])).toBe(false)
  })

  it('does not coerce members', () => {
    expect(sameMembers([1], ['1'])).toBe(false)
  })

  it('reads an empty array, undefined and null as the same empty selection', () => {
    expect(sameMembers([], [])).toBe(true)
    expect(sameMembers([], undefined)).toBe(true)
    expect(sameMembers(undefined, [])).toBe(true)
    expect(sameMembers([], null)).toBe(true)
    expect(sameMembers(null, [])).toBe(true)
    expect(sameMembers(undefined, null)).toBe(true)
    expect(sameMembers(null, undefined)).toBe(true)
    expect(sameMembers(undefined, undefined)).toBe(true)
    expect(sameMembers(null, null)).toBe(true)
  })

  it('separates a non-empty selection from a missing one', () => {
    expect(sameMembers([1], undefined)).toBe(false)
    expect(sameMembers(undefined, [1])).toBe(false)
    expect(sameMembers([1], null)).toBe(false)
    expect(sameMembers(null, [1])).toBe(false)
  })

  it('falls back to === for a non-array operand', () => {
    expect(sameMembers(true, true)).toBe(true)
    expect(sameMembers(true, false)).toBe(false)
    expect(sameMembers('a', 'a')).toBe(true)
    expect(sameMembers('a', ['a'])).toBe(false)
    expect(sameMembers(0, [])).toBe(false)
    const obj = {}
    expect(sameMembers(obj, obj)).toBe(true)
    expect(sameMembers({}, {})).toBe(false)
  })
})
