/**
 * Scaffolding shared by the raw Autocomplete's spec and behavior story files: the option fixtures, the stateful story
 * component with its value readouts, and the title-less meta base each file spreads under its own literal `title`. The
 * name deliberately misses main.ts's story globs, so nothing here indexes as a story — see
 * .claude/rules/storybook.md § Story taxonomy.
 */

import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { Caption } from '@alienfast/ui/typo'
import { Autocomplete, type AutocompleteProps, TextField } from '@mui/material'
import type { Meta } from '@storybook/nextjs-vite'
import { useState } from 'react'

export interface Option {
  label: string
  value: string
}

export const options: Option[] = [
  { label: 'Red', value: 'red' },
  { label: 'Orange', value: 'orange' },
  { label: 'Yellow', value: 'yellow' },
  { label: 'Green', value: 'green' },
  { label: 'Blue', value: 'blue' },
  { label: 'Purple', value: 'purple' },
]

export interface StoryProps
  extends Omit<AutocompleteProps<Option, false, false, true>, 'renderInput' | 'options'> {
  /** Initial input value */
  model?: string
}

export function AutocompleteStory({ model, ...props }: StoryProps) {
  const [value, setValue] = useState<Option | null>(null)
  const [inputValue, setInputValue] = useState(model ?? '')

  return (
    <>
      <Autocomplete
        {...props}
        freeSolo
        options={options}
        value={value}
        inputValue={inputValue}
        onChange={(_event, newValue) => setValue(newValue as Option | null)}
        onInputChange={(_event, newInputValue) => setInputValue(newInputValue)}
        getOptionLabel={(option) => (typeof option === 'string' ? option : option.label)}
        renderInput={(params) => <TextField {...params} label="Color" />}
        sx={{ width: 300 }}
      />
      <Caption id="input-value">Input: {JSON.stringify(inputValue)}</Caption>
      <Caption id="selected-value">Selected: {JSON.stringify(value)}</Caption>
    </>
  )
}

export const autocompleteMeta = {
  args: {},
  argTypes: {
    model: {
      control: 'text',
      description: 'Initial input value',
    },
  },
  component: AutocompleteStory,
  parameters: Chromatic.xs,
} satisfies Meta<typeof AutocompleteStory>
