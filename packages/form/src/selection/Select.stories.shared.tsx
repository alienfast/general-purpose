/**
 * Scaffolding shared by Select's spec and behavior story files: the form-wrapping select template every story renders
 * through, and the title-less meta base each file spreads under its own literal `title`. The name deliberately misses
 * main.ts's story globs, so nothing here indexes as a story — see .claude/rules/storybook.md § Story taxonomy.
 */
import { MenuItem } from '@alienfast/ui/menu'
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import type { Meta } from '@storybook/nextjs-vite'
import type { ReactNode } from 'react'

import { ColorSuggestions } from '../auto-complete/__tests__/color.ts'
import { Form, type FormProps } from '../Form.tsx'
import { Select, type SelectProps } from './Select.tsx'

export interface SelectTemplateProps extends SelectProps {
  model?: FormProps['model']
  schema?: FormProps['schema']
  children?: ReactNode
}

export const SelectTemplate = (props: SelectTemplateProps) => {
  const { children, model, schema, ...rest } = props
  return (
    <Form model={model} schema={schema}>
      <Select {...rest}>
        {ColorSuggestions.map((suggestion, _index) => (
          <MenuItem key={suggestion.value} value={suggestion.value}>
            {suggestion.label}
          </MenuItem>
        ))}
      </Select>
      {children}
    </Form>
  )
}

export const selectMeta = {
  args: { hint: 'Hint', label: 'Pick a color', name: 'colorSelect' },
  component: SelectTemplate,
  parameters: Chromatic.xs,
} satisfies Meta<typeof SelectTemplate>
