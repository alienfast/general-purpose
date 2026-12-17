import { CardContentError } from '@alienfast/ui/card'
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'

import { Form } from '../Form.tsx'

// NOTE: This tests a ui package component but uses form components,
// so it lives here to avoid circular dependencies.

const meta: Meta<typeof CardContentError> = {
  component: CardContentError,
  parameters: Chromatic.xs,
  title: 'ui/Card/CardContentError',
}
export default meta
type Story = StoryObj<typeof CardContentError>

export const Default: Story = {
  render: (args) => (
    <Form onSubmit={() => {}}>
      Should show nothing below:
      <CardContentError {...args} />
    </Form>
  ),
}

export const Children: Story = {
  args: {
    children: ['This is a supplied error message', 'This is another supplied error message'],
  },
  render: (args) => (
    <Form onSubmit={() => {}}>
      <CardContentError {...args} />
    </Form>
  ),
}
