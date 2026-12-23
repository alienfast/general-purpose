import { Chromatic } from '@alienfast/ui/test/Chromatic'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import arrayMutators from 'final-form-arrays'
import { Form } from '../Form.tsx'
import { setValue } from '../mutators.ts'
import type { PersistedAttachment } from './AttachmentsBody.tsx'
import { AttachmentsField } from './AttachmentsField.tsx'

const att = (id: number, filename: string): PersistedAttachment => ({
  attachment: { filename, url: `https://example.com/files/${filename}` },
  id,
})

const documents: PersistedAttachment[] = [att(1, 'report.pdf'), att(2, 'agreement.docx')]

interface StoryArgs {
  documents: PersistedAttachment[]
  disabled?: boolean
}

/**
 * The staged field renders the same body as `Attachments`, but its add/delete write to final-form state (persisted on
 * the parent form's submit) rather than firing a mutation. It must live inside a `<Form>` with the `setValue` +
 * array mutators registered.
 */
function AttachmentsFieldStory({ documents: model, disabled }: StoryArgs) {
  return (
    <Form model={{ documents: model }} mutators={{ setValue, ...arrayMutators }}>
      <AttachmentsField disabled={disabled} name="documents[]" />
    </Form>
  )
}

/**
 * Single-file mode: the field value is a scalar `AttachmentItem | undefined` (no array, plain field name), and the
 * dropzone hides once one file is present.
 */
function AttachmentsFieldSingleStory({ document }: { document?: PersistedAttachment }) {
  return (
    <Form model={{ document }}>
      <AttachmentsField multiple={false} name="document" />
    </Form>
  )
}

const meta = {
  args: { documents },
  component: AttachmentsFieldStory,
  parameters: Chromatic.options('lg', {}),
  title: 'form/file/AttachmentsField',
} satisfies Meta<typeof AttachmentsFieldStory>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Empty: Story = {
  args: { documents: [] },
}

export const ReadOnly: Story = {
  args: { disabled: true },
}

/** Single-file mode: the dropzone is hidden while one file is present — delete it to swap in another. */
export const Single: Story = {
  render: () => <AttachmentsFieldSingleStory document={att(1, 'report.pdf')} />,
}

/** Single-file mode, empty: the lone dropzone accepts exactly one file. */
export const SingleEmpty: Story = {
  render: () => <AttachmentsFieldSingleStory />,
}
