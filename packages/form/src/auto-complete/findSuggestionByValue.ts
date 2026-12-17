import { Logger } from '@alienfast/logger'

import type { Suggestion } from './types.ts'

const log = Logger.get('AutoComplete')
/**
 *TODO figure out value type
 * @param value - expecting string | null, but FF types imply it's FieldValue, which I think is incorrect.
 * @param suggestions
 * @returns {*}
 */
export function findSuggestionByValue<FieldValue extends Suggestion>(
  value: FieldValue | string | null | undefined,
  suggestions: readonly FieldValue[],
  caseSensitive = true,
): null | FieldValue {
  if (!value || (typeof value === 'string' && value.length === 0)) {
    return null
  }

  let result = null

  if (typeof value === 'string') {
    const valueCaseAdjusted = caseSensitive ? value : value.toLowerCase()
    for (const suggestion of suggestions) {
      let v = typeof suggestion === 'string' ? suggestion : suggestion.value
      v = caseSensitive ? v : v.toLowerCase()
      if (v === valueCaseAdjusted) {
        result = suggestion
        break
      }
    }
  } else {
    result = value // in the unexpected (and probably FF incorrectly typed) case where it is FieldValue
  }

  log.debug('findSuggestionByValue', result, 'from', value, 'suggestions:', suggestions)

  return result
}
