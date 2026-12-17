import { useDebounceEffect } from '@alienfast/ui/useDebounceEffect'
import type { AutocompleteInputChangeReason } from '@mui/material/useAutocomplete'
import { type SyntheticEvent, useCallback, useState } from 'react'

/**
 * The input half of a server-searched `AutoComplete`: the raw text, the trimmed debounced term a query keys on, and the `onInputChange` that feeds them.
 * It exists because the rule for when the text resets was copied into each picker that adopts this hook, and copies are what drift.
 */

const DEBOUNCE_MS = 300

// Trims whitespace, control and format characters from both edges before the term is counted against a minimum length.
// `String#trim` leaves control and format characters (ZWSP, soft hyphen, NUL) in place, so a term padded with them would clear a client floor that a server
// stripping them would then refuse.
const STRIPPED_EDGES = /^[\s\p{Cc}\p{Cf}]+|[\s\p{Cc}\p{Cf}]+$/gu
const trimEdges = (text: string) => text.replace(STRIPPED_EDGES, '')

export interface ServerSearchInput {
  /** Stable, because `AutoComplete` is `memo()`-wrapped on a shallow prop comparison. */
  onInputChange: (
    event: SyntheticEvent,
    value: string,
    reason: AutocompleteInputChangeReason,
  ) => void
  /** Drops the typed text and the term at once, for a host that disables the search without unmounting. Stable. */
  reset: () => void
  /**
   * Sets the typed text and the term at once, with no debounce: what the initial term does at mount, for a host that learns its starting text after
   * the hook is already mounted. Stable.
   */
  seed: (text: string) => void
  /** The trimmed text, `DEBOUNCE_MS` after the last keystroke: the value a query keys on. */
  term: string
  /** The raw text as typed, ahead of the debounce. */
  typed: string
  /** `typed` trimmed the way `term` is, ahead of the debounce: what a host compares against `term` or measures against a floor. */
  trimmedTyped: string
}

export const useServerSearchInput = (initialTerm = ''): ServerSearchInput => {
  const [typed, setTyped] = useState(initialTerm)
  const [term, setTerm] = useState(trimEdges(initialTerm))

  useDebounceEffect(() => setTerm(trimEdges(typed)), DEBOUNCE_MS, [typed])

  const onInputChange = useCallback(
    (_event: SyntheticEvent, value: string, reason: AutocompleteInputChangeReason) => {
      if (reason === 'input') setTyped(value)
      // MUI's clearOnBlur (default on for a non-freeSolo field) fires 'blur' with an empty value when the user leaves the field without selecting. That and
      // 'clear' carry no search, so the typed text has to go too, or a search that matched nothing strands the picker on that empty result set until the user
      // types and deletes a character. 'reset' is ignored on purpose: editing past a committed option reports 'reset' with '' right after the 'input' that
      // carries the edit, while the input keeps showing that edit, so honoring it would empty the search the user is looking at.
      else if (reason === 'clear' || (reason === 'blur' && value === '')) setTyped('')
    },
    [],
  )

  const seed = useCallback((text: string) => {
    setTyped(text)
    setTerm(trimEdges(text))
  }, [])

  const reset = useCallback(() => seed(''), [seed])

  return { onInputChange, reset, seed, term, trimmedTyped: trimEdges(typed), typed }
}
