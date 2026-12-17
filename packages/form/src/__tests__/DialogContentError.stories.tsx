import { DialogContentError } from '@alienfast/ui/dialog/DialogContentError'
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'

import { Form } from '../Form.tsx'

// NOTE: This tests a ui package component but uses form components,
// so it lives here to avoid circular dependencies.

const meta: Meta<typeof DialogContentError> = {
  component: DialogContentError,
  parameters: Chromatic.xs,
  title: 'ui/Dialog/DialogContentError',
}
export default meta
type Story = StoryObj<typeof DialogContentError>

export const Default: Story = {
  render: (args) => (
    <Form onSubmit={() => {}}>
      Should show nothing below:
      <DialogContentError {...args} />
    </Form>
  ),
}

export const Children: Story = {
  args: {
    children: ['This is a supplied error message', 'This is another supplied error message'],
  },
  render: (args) => (
    <Form onSubmit={() => {}}>
      <DialogContentError {...args} />
    </Form>
  ),
}
