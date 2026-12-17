import { Logger } from '@alienfast/logger'

import { findSuggestionByValue } from './findSuggestionByValue.ts'
import type { Suggestion } from './types.ts'

const log = Logger.get('AutoComplete')
/**
 *
 * @param value
 * @param suggestions
 * @param displayValue - if true, will simply return the given value
 * @returns {*} always return something, <input value> must be non null
 */
export function mapSuggestionValueToLabel(
  value: string | null | undefined,
  suggestions: Suggestion[],
  displayValue = false,
  caseSensitive = true,
): string {
  let result: string | null | undefined = null
  if (displayValue) {
    result = value
  } else {
    const suggestion = findSuggestionByValue(value, suggestions, caseSensitive)
    if (suggestion) {
      result = typeof suggestion === 'string' ? suggestion : suggestion.label
    }
  }
  // ensure it has a value
  result = result || ''
  log.debug(
    'mapSuggestionValueToLabel',
    result,
    'from',
    value,
    'suggestions:',
    suggestions,
    displayValue,
  )
  return result
}
