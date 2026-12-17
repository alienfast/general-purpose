export interface BaseSuggestion {
  label: string
}

export interface Suggestion<T = string> extends BaseSuggestion {
  value: T
}

export type MappedValue = null | { result: string; suggestion: Suggestion }
