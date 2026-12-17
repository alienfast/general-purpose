/**
 * Scaffolding shared by DateText's spec and behavior story files: the form-wrapping story components, their props, and
 * the title-less meta base each file spreads under its own literal `title`. The name deliberately misses main.ts's
 * story globs, so nothing here indexes as a story — see .claude/rules/storybook.md § Story taxonomy.
 */
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { Caption } from '@alienfast/ui/typo'
import { object, string } from '@alienfast/validation/base'
import type { Meta } from '@storybook/nextjs-vite'
import dayjs from 'dayjs'
import { FormSpy } from 'react-final-form'
import { useTranslation } from 'react-i18next'
import { Form } from '../Form.tsx'
import { Submit } from '../Submit.tsx'
import { DateText, type DateTextProps } from './index.ts'

export interface StoryProps extends DateTextProps {
  /** Initial value for the date field */
  model: string | null | undefined
}

export function DateTextStory({ model, ...props }: StoryProps) {
  return (
    <Form model={{ [props.name]: model }}>
      <DateText {...props} />
      <FormSpy subscription={{ values: true }}>
        {({ values }) => (
          <Caption id="date-value">Value: {JSON.stringify(values?.[props.name])}</Caption>
        )}
      </FormSpy>
    </Form>
  )
}

/** A date the schema allows to be absent, so an emptied field is a valid `null`. */
const nullableDateSchema = object({ date: string().min(10, 'invalidDate').nullable() })
/** A date the schema requires, so an emptied field is the required error. */
const requiredDateSchema = object({ date: string().required() })
/** A site restriction of the schema's own, which a date field must leave to the schema to report. */
const noFutureDateSchema = object({
  date: string()
    .nullable()
    .test(
      'notFuture',
      'Date cannot be in the future',
      (value) => !value || !dayjs(value).isAfter(dayjs(), 'day'),
    ),
})

const schemas = {
  noFuture: noFutureDateSchema,
  nullable: nullableDateSchema,
  required: requiredDateSchema,
}

export interface SubmitStoryProps extends Omit<StoryProps, 'onSubmit'> {
  /** Receives the submitted values; a story that expects a refusal asserts it was never called. */
  onSubmit: (values: Record<string, unknown>) => void
  /** Which real schema the form carries. */
  schemaKind: keyof typeof schemas
}

/** A schema-bearing form with a Save button, so a play can submit by clicking Save or by pressing Enter in the field. */
export function DateTextSubmitStory({ model, onSubmit, schemaKind, ...props }: SubmitStoryProps) {
  const { t } = useTranslation('common')
  return (
    <Form model={{ [props.name]: model }} onSubmit={onSubmit} schema={schemas[schemaKind]} t={t}>
      <DateText {...props} />
      <Submit>Save</Submit>
      <FormSpy subscription={{ values: true }}>
        {({ values }) => (
          <Caption id="date-value">Value: {JSON.stringify(values?.[props.name])}</Caption>
        )}
      </FormSpy>
    </Form>
  )
}

export const dateTextMeta = {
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
  component: DateTextStory,
  parameters: Chromatic.xs,
} satisfies Meta<typeof DateTextStory>
