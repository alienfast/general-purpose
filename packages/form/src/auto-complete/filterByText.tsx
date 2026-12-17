import { Logger } from '@alienfast/logger'
import { useDeferredValue, useMemo } from 'react'

import type { Suggestion } from './types.ts'

const log = Logger.get('AutoComplete')

/**
 * Will do a partial, non-case sensitive match to the suggestions
 * @param inputText
 * @param suggestions
 * @param maxSuggestions
 * @param matchExact
 * @returns {*}
 */
export function filterByText(
  inputText: string | undefined | null,
  suggestions: Suggestion[],
  maxSuggestions = 5,
  matchExact = true,
) {
  const inputValue = (inputText || '').trim().toLowerCase()
  const inputLength = inputValue.length
  const hasAny = inputLength === 0
  let count = 0

  const results = suggestions.filter((suggestion) => {
    const text = typeof suggestion === 'string' ? suggestion : suggestion.label.toLowerCase()
    const keep =
      count < maxSuggestions &&
      (hasAny || matchExact ? text.startsWith(inputValue) : text.includes(inputValue))

    if (keep) {
      count += 1
    }

    return keep
  })

  log.debug('filterByText', inputText, suggestions, maxSuggestions, results)
  return results
}

/**
 * Hook version of filterByText that uses useDeferredValue for better performance
 * during frequent search operations. The input text filtering is deferred to
 * prevent blocking the UI during typing.
 *
 * @param inputText - The search input text
 * @param suggestions - Array of suggestions to filter
 * @param maxSuggestions - Maximum number of suggestions to return (default: 5)
 * @param matchExact - Whether to use startsWith (true) or includes (false) matching (default: true)
 * @returns Filtered suggestions array
 */
export function useFilterByText(
  inputText: string | undefined | null,
  suggestions: Suggestion[],
  maxSuggestions = 5,
  matchExact = true,
) {
  // Defer the input text to prevent blocking during rapid typing
  const deferredInputText = useDeferredValue(inputText)

  // Memoize the filtering operation based on deferred input
  const filteredSuggestions = useMemo(() => {
    return filterByText(deferredInputText, suggestions, maxSuggestions, matchExact)
  }, [deferredInputText, suggestions, maxSuggestions, matchExact])

  return {
    filteredSuggestions,
    // Include isPending to let consumers show loading states during deferred updates
    isPending: inputText !== deferredInputText,
  }
}
