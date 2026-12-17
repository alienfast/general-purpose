/**
 * Scaffolding shared by ListSearch's spec and behavior story files: the colour options, the form-value spy readout, and
 * the title-less meta base each file spreads under its own literal `title`. The name deliberately misses main.ts's
 * story globs, so nothing here indexes as a story — see .claude/rules/storybook.md § Story taxonomy.
 */
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { Caption } from '@alienfast/ui/typo'
import type { Meta } from '@storybook/nextjs-vite'

import { Spy } from '../Spy.tsx'
import type { Suggestion } from './index.ts'
import { ListSearch } from './ListSearch.tsx'

export const ColorSuggestions: Suggestion[] = [
  { label: 'Red', value: 'red' },
  { label: 'Orange', value: 'orange' },
  { label: 'Yellow', value: 'yellow' },
  { label: 'Green', value: 'green' },
  { label: 'Blue', value: 'blue' },
  { label: 'Purple', value: 'purple' },
]

/** Displays the current form value for the colorSearch field */
export function FormValue() {
  return (
    <Spy name="colorSearch">
      {({ value }) => <Caption data-testid="form-values">Form value: {value as string}</Caption>}
    </Spy>
  )
}

export const listSearchMeta = {
  args: { name: 'colorSearch', options: ColorSuggestions, placeholder: 'Search' },
  component: ListSearch,
  parameters: Chromatic.xs,
} satisfies Meta<typeof ListSearch>
