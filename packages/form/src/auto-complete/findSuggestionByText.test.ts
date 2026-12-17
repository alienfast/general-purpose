import { describe, expect, it } from 'vitest'
import { findSuggestionByText } from './findSuggestionByText.ts'

const apex = { label: 'Acme Widgets', value: '1' }
const zenith = { label: 'Zenith Gadgets', value: '2' }
const apexTwin = { label: 'Acme Widgets', value: '3' }
const apexUpper = { label: 'ACME WIDGETS', value: '4' }

describe('findSuggestionByText', () => {
  it('returns the single suggestion whose label matches exactly', () => {
    expect(findSuggestionByText('Acme Widgets', [apex, zenith])).toBe(apex)
  })

  it('returns null when nothing matches', () => {
    expect(findSuggestionByText('Harbor', [apex, zenith])).toBeNull()
  })

  it('returns null for empty input', () => {
    expect(findSuggestionByText('', [apex])).toBeNull()
    expect(findSuggestionByText(null, [apex])).toBeNull()
  })

  it('matches case-insensitively when asked', () => {
    expect(findSuggestionByText('acme widgets', [apex, zenith], false)).toBe(apex)
  })

  // Labels are not unique, and the typed-commit path has no way to ask which duplicate was meant —
  // answering with the first would silently commit the wrong record for every duplicate after it.
  it('returns null when two suggestions share the matched label', () => {
    expect(findSuggestionByText('Acme Widgets', [apex, zenith, apexTwin])).toBeNull()
  })

  it('returns null when labels collide only under case-insensitive matching', () => {
    expect(findSuggestionByText('acme widgets', [apex, apexUpper], false)).toBeNull()
    // The same pair stays unambiguous case-sensitively.
    expect(findSuggestionByText('Acme Widgets', [apex, apexUpper])).toBe(apex)
  })
})
