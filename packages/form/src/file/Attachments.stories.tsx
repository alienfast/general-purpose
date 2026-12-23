import { StatesMatrix } from '@alienfast/ui/test/StatesMatrix'
import { Stack } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, waitFor, within } from 'storybook/test'
import {
  type AttachmentsStory,
  att,
  attachmentsMeta,
  dropFiles,
  PDF_ONLY,
  png,
  sample,
} from './Attachments.stories.shared.tsx'
import { Attachments } from './Attachments.tsx'
import { AttachmentsBody } from './AttachmentsBody.tsx'

const meta = {
  ...attachmentsMeta,
  title: 'form/file/Attachments',
} satisfies Meta<typeof AttachmentsStory>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

const noop = () => {}

/**
 * Every branch the body picks between, side by side with the output each should produce. The pending, inline error and warning rows render the shared body
 * directly: `Attachments` reaches them only through a write in flight or a rejected one, which `FailureSeverityInline` and the held-write stories drive.
 * The play drops a wrong-type file on the rejection row, the one state that is internal to the body.
 */
export const AllStates: Story = {
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getByTestId('rejection')
    dropFiles(row, png('shot.png'))
    await waitFor(() => expect(within(row).getByText('Unsupported file type')).toBeInTheDocument())
  },
  render: () => (
    <StatesMatrix
      cases={[
        {
          expected: 'The empty notice, no dropzone',
          render: <Attachments attachments={[]} disabled onDelete={noop} onUpload={noop} />,
          title: 'Read-only, empty',
        },
        {
          expected: 'The dropzone prompt for a first file',
          render: <Attachments attachments={[]} onDelete={noop} onUpload={noop} />,
          title: 'Empty',
        },
        {
          expected: 'Rows with download links, no Delete, no dropzone',
          render: <Attachments attachments={sample} disabled onDelete={noop} onUpload={noop} />,
          title: 'Read-only, populated',
        },
        {
          expected: 'Delete rows name the wait; the dropzone shows a spinner',
          render: (
            <AttachmentsBody items={sample.slice(0, 2)} pending onAddFiles={noop} onDelete={noop} />
          ),
          title: 'Pending',
        },
        {
          expected: 'A banner reading "Unsupported file type" above the dropzone',
          render: (
            <Stack data-testid="rejection">
              <Attachments
                accept={PDF_ONLY}
                attachment={null}
                multiple={false}
                onDelete={noop}
                onUpload={noop}
              />
            </Stack>
          ),
          title: 'Drop rejection',
        },
        {
          expected: 'An error alert above the dropzone',
          render: (
            <AttachmentsBody error="Upload failed" items={[]} onAddFiles={noop} onDelete={noop} />
          ),
          title: 'Inline error',
        },
        {
          expected: 'A warning alert above the dropzone',
          render: (
            <AttachmentsBody
              error="Upload unconfirmed"
              errorSeverity="warning"
              items={[]}
              onAddFiles={noop}
              onDelete={noop}
            />
          ),
          title: 'Inline warning',
        },
        {
          expected: 'One row with Delete; the dropzone offers to replace it',
          render: (
            <Attachments
              attachment={att(1, 'report.pdf')}
              multiple={false}
              onDelete={noop}
              onUpload={noop}
            />
          ),
          title: 'Single file, present',
        },
        {
          expected: 'Rows with Delete; the dropzone offers additional files',
          render: <Attachments attachments={sample} onDelete={noop} onUpload={noop} />,
          title: 'Multiple files',
        },
      ]}
    />
  ),
}
