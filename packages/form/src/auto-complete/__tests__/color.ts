import { object, string } from '@alienfast/validation/base'
import type { Suggestion } from '../index.ts'

export const ColorSuggestions: readonly Suggestion[] = [
  { label: 'Red', value: 'r' },
  { label: 'Orange', value: 'o' },
  { label: 'Yellow', value: 'y' },
]

export const colorSchema = object().shape({
  colorAutoComplete: string().matches(
    /(Red|Orange|Yellow|Green|Blue|Purple|Black|White)/,
    'string.matches',
  ),
})
