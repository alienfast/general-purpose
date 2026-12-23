import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { att } from './Attachments.stories.shared.tsx'
import {
  AttachmentsFieldSingleStory,
  type AttachmentsFieldStory,
  attachmentsFieldMeta,
} from './AttachmentsField.stories.shared.tsx'

const meta = {
  ...attachmentsFieldMeta,
  title: 'form/file/AttachmentsField',
} satisfies Meta<typeof AttachmentsFieldStory>

export default meta
type Story = StoryObj<typeof meta>

/**
 * The staged field renders the same body as `Attachments`, under a label and hint derived from its name, but its add/delete write to final-form state
 * (persisted on the parent form's submit) rather than firing a mutation.
 */
export const Default: Story = {}

export const Empty: Story = {
  args: { documents: [] },
}

export const ReadOnly: Story = {
  args: { disabled: true },
}

/** Single-file mode: the dropzone stays beside the file, and a drop replaces it. */
export const Single: Story = {
  render: () => <AttachmentsFieldSingleStory document={att(1, 'report.pdf')} />,
}

/** Single-file mode, empty: the lone dropzone accepts exactly one file. */
export const SingleEmpty: Story = {
  render: () => <AttachmentsFieldSingleStory />,
}
