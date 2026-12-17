/**
 * The AutoComplete value channel is string-only (`findSuggestionByValue` matches by string equality), while a picker that names a record submits its id as an
 * Int. parse/format bridge the two and keep the form value a real number.
 */
export const parseIntId = (value: string | null | undefined) =>
  value == null || value === '' ? undefined : Number(value)

export const formatIntId = (value: number | null | undefined) =>
  value == null ? '' : String(value)
