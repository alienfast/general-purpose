/**
 * Scaffolding shared by DatePicker's spec and behavior story files: the form-wrapping story components, their props, and
 * the title-less meta base each file spreads under its own literal `title`. The name deliberately misses main.ts's
 * story globs, so nothing here indexes as a story — see .claude/rules/storybook.md § Story taxonomy.
 */
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { Caption } from '@alienfast/ui/typo'
import { mixed, object } from '@alienfast/validation/base'
import type { Meta } from '@storybook/nextjs-vite'
import type { Dayjs } from 'dayjs'
import { FormSpy } from 'react-final-form'
import { useTranslation } from 'react-i18next'
import { Form } from '../Form.tsx'
import { Submit } from '../Submit.tsx'
import { DatePicker, type DatePickerProps } from './index.ts'

export interface StoryProps extends DatePickerProps {
  /** Initial value for the date field */
  model: string | null | undefined
}

export function DatePickerStory({ model, ...props }: StoryProps) {
  return (
    <Form model={{ [props.name]: model }}>
      <DatePicker {...props} />
      <FormSpy subscription={{ values: true }}>
        {({ values }) => (
          <Caption id="date-value">Value: {JSON.stringify(values?.[props.name])}</Caption>
        )}
      </FormSpy>
    </Form>
  )
}

// `mixed` because form state is a 'YYYY-MM-DD' string under dateOnly and a Dayjs otherwise; the entry check, not the schema, is what these forms exercise.
/** A date the schema allows to be absent, so an emptied field is a valid `null`. */
const nullableDateSchema = object({ date: mixed().nullable() })
/** A date the schema requires, so an emptied field is the required error. */
const requiredDateSchema = object({ date: mixed().required() })

export interface SubmitStoryProps extends Omit<StoryProps, 'onSubmit'> {
  /** Receives the submitted values; a story that expects a refusal asserts it was never called. */
  onSubmit: (values: { date: Dayjs | string | null }) => void
  /** Which real schema the form carries. */
  schemaKind: 'nullable' | 'required'
}

/** A schema-bearing form with a Save button, so a play can submit by clicking Save or by pressing Enter in the field. */
export function DatePickerSubmitStory({ model, onSubmit, schemaKind, ...props }: SubmitStoryProps) {
  const { t } = useTranslation('common')
  return (
    <Form
      model={{ [props.name]: model }}
      onSubmit={onSubmit}
      schema={schemaKind === 'nullable' ? nullableDateSchema : requiredDateSchema}
      t={t}
    >
      <DatePicker {...props} />
      <Submit>Save</Submit>
      <FormSpy subscription={{ values: true }}>
        {({ values }) => (
          <Caption id="date-value">Value: {JSON.stringify(values?.[props.name])}</Caption>
        )}
      </FormSpy>
    </Form>
  )
}

export const datePickerMeta = {
  args: {
    name: 'date',
  },
  argTypes: {
    model: {
      control: 'text',
      description: 'Initial value for the date field',
    },
    name: {
      control: 'text',
      description: 'Field name for form binding',
    },
  },
  component: DatePickerStory,
  parameters: Chromatic.xs,
} satisfies Meta<typeof DatePickerStory>
