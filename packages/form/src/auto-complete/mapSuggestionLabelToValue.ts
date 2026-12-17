import { Logger } from '@alienfast/logger'

import { findSuggestionByText } from './findSuggestionByText.ts'
import type { MappedValue, Suggestion } from './types.ts'

const log = Logger.get('AutoComplete')

/**
 *
 * @param inputValue - exact match to text of suggestion
 * @param suggestions
 * @returns suggestion value
 */
export function mapSuggestionLabelToValue(
  inputValue: string | null | undefined,
  suggestions: readonly Suggestion[],
  caseSensitive = true,
): MappedValue {
  const suggestion = findSuggestionByText(inputValue, suggestions, caseSensitive)
  let result: string | null = null
  if (!suggestion) {
    return null
  } else {
    result = typeof suggestion === 'string' ? suggestion : suggestion.value
  }

  log.debug('mapSuggestionTextToValue', result, ' from [', inputValue, ']', suggestions)

  return { result, suggestion }
}
