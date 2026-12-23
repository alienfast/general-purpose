import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { AttachmentActionError } from './AttachmentActionError.ts'
import {
  AttachmentsSingleStory,
  type AttachmentsStory,
  att,
  attachmentsMeta,
  fileInput,
} from './Attachments.stories.shared.tsx'
import { Attachments } from './Attachments.tsx'

const meta = {
  ...attachmentsMeta,
  title: 'form/file/Attachments',
} satisfies Meta<typeof AttachmentsStory>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Empty: Story = {
  args: { attachments: [] },
}

/** Read-only: no upload button, no delete buttons; links stay downloadable. */
export const ReadOnly: Story = {
  args: { disabled: true },
}

/** Single-file mode: the dropzone is hidden while one file is present — delete it to swap in another. */
export const Single: Story = {
  render: () => <AttachmentsSingleStory attachment={att(1, 'report.pdf')} />,
}

/**
 * Instant upload failure surfaces inline via the shared `AlertContent` (the mutation-`error` branch — distinct from
 * the drop-`rejection` branch exercised by `SingleRejectsMultipleFiles`). The message is deliberately distinct so the
 * two error branches aren't conflated.
 */
export const InstantUploadError: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.upload(
      fileInput(canvasElement),
      new File(['a'], 'one.pdf', { type: 'application/pdf' }),
    )
    await waitFor(() =>
      expect(within(canvasElement).getByText('Upload failed')).toBeInTheDocument(),
    )
  },
  render: () => (
    <Attachments
      attachments={[]}
      onDelete={() => {}}
      onUpload={() => {
        throw new Error('Upload failed')
      }}
    />
  ),
}

/** The unconfirmed-outcome state: a failure raised as an `AttachmentActionError` renders as a warning alert instead of an error. */
export const InstantUploadWarning: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.upload(
      fileInput(canvasElement),
      new File(['a'], 'one.pdf', { type: 'application/pdf' }),
    )
    await waitFor(() =>
      expect(within(canvasElement).getByText('Upload unconfirmed')).toBeInTheDocument(),
    )
  },
  render: () => (
    <Attachments
      attachments={[]}
      onDelete={() => {}}
      onUpload={() => {
        throw new AttachmentActionError('Upload unconfirmed', 'warning')
      }}
    />
  ),
}
