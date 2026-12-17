/**
 * Scaffolding shared by DateTimePicker's spec and behavior story files: the form-wrapping story component, its props,
 * and the title-less meta base each file spreads under its own literal `title`. The name deliberately misses main.ts's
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
import { DateTimePicker, type DateTimePickerProps } from './index.ts'

export interface StoryProps extends DateTimePickerProps {
  /** Initial value for the datetime field */
  model: string | null | undefined
}

export function DateTimePickerStory({ model, ...props }: StoryProps) {
  return (
    <Form model={{ [props.name]: model }}>
      <DateTimePicker {...props} />
      <FormSpy subscription={{ values: true }}>
        {({ values }) => (
          <Caption id="date-value">Value: {JSON.stringify(values?.[props.name])}</Caption>
        )}
      </FormSpy>
    </Form>
  )
}

/** A date-time the schema allows to be absent, so an emptied field is a valid `null`. */
const nullableDateTimeSchema = object({ datetime: mixed<string | Dayjs>().nullable() })
/** A date-time the schema requires, so an emptied field is the required error. */
const requiredDateTimeSchema = object({ datetime: mixed<string | Dayjs>().required() })

export interface SubmitStoryProps extends Omit<StoryProps, 'onSubmit'> {
  /** Receives the submitted values; a story that expects a refusal asserts it was never called. */
  onSubmit: (values: Record<string, unknown>) => void
  /** Which real schema the form carries. */
  schemaKind: 'nullable' | 'required'
}

/** A schema-bearing form with a Save button, so a play can submit by clicking Save or by pressing Enter in the field. */
export function DateTimePickerSubmitStory({
  model,
  onSubmit,
  schemaKind,
  ...props
}: SubmitStoryProps) {
  const { t } = useTranslation('common')
  return (
    <Form
      model={{ [props.name]: model }}
      onSubmit={onSubmit}
      schema={schemaKind === 'nullable' ? nullableDateTimeSchema : requiredDateTimeSchema}
      t={t}
    >
      <DateTimePicker {...props} />
      <Submit>Save</Submit>
      <FormSpy subscription={{ values: true }}>
        {({ values }) => (
          <Caption id="date-value">Value: {JSON.stringify(values?.[props.name])}</Caption>
        )}
      </FormSpy>
    </Form>
  )
}

export const dateTimePickerMeta = {
  args: {
    name: 'datetime',
  },
  argTypes: {
    model: {
      control: 'text',
      description: 'Initial value for the datetime field',
    },
    name: {
      control: 'text',
      description: 'Field name for form binding',
    },
  },
  component: DateTimePickerStory,
  parameters: Chromatic.xs,
} satisfies Meta<typeof DateTimePickerStory>
