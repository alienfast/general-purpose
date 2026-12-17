/**
 * Scaffolding shared by Switch's spec and behavior story files: the SelectionGroup-of-switches template every story
 * renders through, and the title-less meta base each file spreads under its own literal `title`. The name deliberately
 * misses main.ts's story globs, so nothing here indexes as a story — see .claude/rules/storybook.md § Story taxonomy.
 */
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import type { Meta } from '@storybook/nextjs-vite'
import type { ReactNode } from 'react'

import { ColorSuggestions } from '../auto-complete/__tests__/color.ts'
import { Form, type FormProps } from '../Form.tsx'
import { SelectionGroup, type SelectionGroupProps } from './SelectionGroup.tsx'
import { Switch } from './Switch.tsx'

export type SelectionGroupTemplateProps = SelectionGroupProps & {
  model?: FormProps['model']
  schema?: FormProps['schema']
  children?: ReactNode
}

export const SelectionGroupTemplate = (props: SelectionGroupTemplateProps) => {
  const { children, model, schema, ...rest } = props
  return (
    <Form model={model} schema={schema}>
      <SelectionGroup {...rest}>
        {ColorSuggestions.map((suggestion, index) => (
          <Switch
            key={suggestion.label}
            label={suggestion.label}
            name={suggestion.label}
            disabled={index > 1}
          />
        ))}
      </SelectionGroup>
      {children}
    </Form>
  )
}

export const switchMeta = {
  args: { hint: 'Hint', label: 'Choose colors', name: 'chooseColors' },
  component: SelectionGroupTemplate,
  parameters: Chromatic.xs,
} satisfies Meta<typeof SelectionGroupTemplate>
