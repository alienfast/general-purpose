/**
 * Scaffolding shared by AttachmentsField's spec and behavior story files: the forms that mount the field, the probe that reads the form's own state back,
 * and the title-less meta base each file spreads under its own literal `title`. The name deliberately misses main.ts's story globs, so nothing here indexes
 * as a story — see .claude/rules/storybook.md § File placement and format.
 */
import { Button } from '@alienfast/ui/button/Button'
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { Stack } from '@mui/material'
import type { Meta } from '@storybook/nextjs-vite'
import { FormSpy } from 'react-final-form'
import { useTranslation } from 'react-i18next'
import { Form, type FormProps } from '../Form.tsx'
import type { Labels } from '../types.ts'
import { att } from './Attachments.stories.shared.tsx'
import type { PersistedAttachment } from './Attachments.tsx'
import { type AttachmentItem, AttachmentsField } from './AttachmentsField.tsx'

export const documents: PersistedAttachment[] = [att(1, 'report.pdf'), att(2, 'agreement.docx')]

const itemName = (item: AttachmentItem) =>
  item instanceof File ? item.name : item.attachment.filename

/** The field's form value as text: the item names in order, `[]` for an empty list, and `null` and `undefined` spelled out since they mean different things. */
const describeValue = (value: unknown): string => {
  if (value === null) return 'null'
  if (value === undefined) return 'undefined'
  if (Array.isArray(value)) return value.length === 0 ? '[]' : value.map(itemName).join(',')
  return itemName(value as AttachmentItem)
}

/** Reads the field's value, pristine, touched and visited state straight from the form, so a play asserts what a submit would carry. */
export const FormValueProbe = ({ name }: { name: string }) => (
  <FormSpy subscription={{ pristine: true, touched: true, values: true, visited: true }}>
    {({ pristine, touched, values, visited }) => (
      <Stack
        data-pristine={pristine}
        data-testid="form-value"
        data-touched={touched?.[name] === true}
        data-visited={visited?.[name] === true}
        sx={{ display: 'none' }}
      >
        {describeValue(values[name])}
      </Stack>
    )}
  </FormSpy>
)

interface FieldFormProps {
  labels?: Labels
  schema?: FormProps['schema']
  disabled?: boolean
  /** Renders a focusable element after the field, so a play can move focus out of it. */
  withAfter?: boolean
}

export interface MultiStoryArgs extends FieldFormProps {
  documents?: PersistedAttachment[]
}

/** The staged field in multi mode, inside a form whose `t` resolves the field name `documents` against the `test` namespace. */
export function AttachmentsFieldStory({
  disabled,
  documents: model,
  labels,
  schema,
  withAfter,
}: MultiStoryArgs) {
  const { t } = useTranslation('test')
  return (
    <Form labels={labels} model={{ documents: model }} schema={schema} t={t}>
      <AttachmentsField disabled={disabled} name="documents" />
      <FormValueProbe name="documents" />
      {withAfter && <Button>After</Button>}
    </Form>
  )
}

export interface SingleStoryArgs extends FieldFormProps {
  document?: PersistedAttachment
}

/** The staged field in single mode: the value is a scalar, and a deleted file reads `null` rather than `undefined`. */
export function AttachmentsFieldSingleStory({
  disabled,
  document,
  schema,
  withAfter,
}: SingleStoryArgs) {
  const { t } = useTranslation('test')
  return (
    <Form model={{ document }} schema={schema} t={t}>
      <AttachmentsField disabled={disabled} multiple={false} name="document" />
      <FormValueProbe name="document" />
      {withAfter && <Button>After</Button>}
    </Form>
  )
}

export const attachmentsFieldMeta = {
  args: { documents },
  component: AttachmentsFieldStory,
  parameters: Chromatic.options('lg', {}),
} satisfies Meta<typeof AttachmentsFieldStory>
