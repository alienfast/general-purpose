import { Logger } from '@alienfast/logger'

import type { Suggestion } from './types.ts'

const log = Logger.get('AutoComplete')

/**
 *
 * @param inputText - exact match to suggestion text
 * @param suggestions
 * @param caseSensitive - if should be matched case sensitive
 * @returns the single suggestion whose label exactly matches, or null when none — or several — do
 */
export function findSuggestionByText(
  inputText: string | null | undefined,
  suggestions: readonly Suggestion[],
  caseSensitive = true,
): null | Suggestion {
  if (!inputText || inputText.length === 0) {
    return null
  }

  const textCaseAdjusted = caseSensitive ? inputText : inputText.toLowerCase()
  let result: null | Suggestion = null
  let matches = 0
  for (const suggestion of suggestions) {
    let t = typeof suggestion === 'string' ? suggestion : suggestion.label
    t = caseSensitive ? t : t.toLowerCase()
    if (t === textCaseAdjusted) {
      matches += 1
      if (matches === 1) result = suggestion
    }
  }

  // An ambiguous exact match commits nothing. Labels are not unique, and answering with the first of N silently picks the
  // wrong record for every duplicate after it — the typed-commit path in AutoComplete has no way to ask which was meant,
  // while a click resolves by the actual option object and stays safe. Forcing null here forces the explicit click.
  if (matches > 1) {
    log.debug('findSuggestionByText: ambiguous —', matches, 'suggestions match', inputText)
    return null
  }

  log.debug('findSuggestionByText', result, ' from ', inputText, suggestions)

  return result
}
