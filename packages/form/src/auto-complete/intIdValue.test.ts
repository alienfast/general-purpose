import { describe, expect, it } from 'vitest'
import { formatIntId, parseIntId } from './intIdValue.ts'

describe('parseIntId', () => {
  it('turns the string the AutoComplete carries into the number a form submits', () => {
    expect(parseIntId('42')).toBe(42)
  })

  it('reads "0" as the number 0, a real id and not nothing chosen', () => {
    expect(parseIntId('0')).toBe(0)
  })

  it('reads nothing chosen as undefined, never as 0', () => {
    expect(parseIntId('')).toBeUndefined()
    expect(parseIntId(null)).toBeUndefined()
    expect(parseIntId(undefined)).toBeUndefined()
  })
})

describe('formatIntId', () => {
  it('turns the number a form holds into the string the AutoComplete matches options by', () => {
    expect(formatIntId(42)).toBe('42')
    expect(formatIntId(0)).toBe('0')
  })

  it('shows nothing chosen as the empty string', () => {
    expect(formatIntId(null)).toBe('')
    expect(formatIntId(undefined)).toBe('')
  })
})
