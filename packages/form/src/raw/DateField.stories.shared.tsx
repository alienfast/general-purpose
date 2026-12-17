/**
 * Scaffolding shared by the raw DateField's spec and behavior story files: the stateful story component with its value
 * readout, and the title-less meta base each file spreads under its own literal `title`. The name deliberately misses
 * main.ts's story globs, so nothing here indexes as a story — see .claude/rules/storybook.md § Story taxonomy.
 */

import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { Caption } from '@alienfast/ui/typo'
import { DateField, type DateFieldProps } from '@mui/x-date-pickers/DateField'
import type { Meta } from '@storybook/nextjs-vite'
import dayjs, { type Dayjs } from 'dayjs'
import { useState } from 'react'

export interface StoryProps extends Omit<DateFieldProps, 'value' | 'onChange'> {
  /** Initial value for the date field as string (MM-DD-YYYY) */
  model: string | null | undefined
}

export function DateFieldStory({ model, ...props }: StoryProps) {
  const initialValue = model ? dayjs(model, 'MM-DD-YYYY') : null
  const [value, setValue] = useState<Dayjs | null>(initialValue)

  return (
    <>
      <DateField
        {...props}
        value={value}
        onChange={(newValue) => setValue(newValue)}
        format="MM-DD-YYYY"
      />
      <Caption id="date-value">
        Value: {JSON.stringify(value?.isValid() ? value.format('MM-DD-YYYY') : value)}
      </Caption>
    </>
  )
}

export const dateFieldMeta = {
  args: {
    label: 'Date',
  },
  argTypes: {
    model: {
      control: 'text',
      description: 'Initial value for the date field (MM-DD-YYYY format)',
    },
  },
  component: DateFieldStory,
  parameters: Chromatic.xs,
} satisfies Meta<typeof DateFieldStory>
