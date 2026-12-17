import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { userEvent, waitFor, within } from 'storybook/test'

import { Form } from './Form.tsx'
import { Submit } from './Submit.tsx'
import { Text } from './text/Text.tsx'

const meta: Meta<typeof Submit> = {
  component: Submit,
  parameters: Chromatic.xs,
  title: 'form/Submit',
}
export default meta
type Story = StoryObj<typeof Submit>

export const Default: Story = {
  args: { children: 'Submit (disabled by default)' },
  decorators: [
    (Story) => (
      <Form onSubmit={() => {}}>
        <Story />
      </Form>
    ),
  ],
}

export const IgnorePristine: Story = {
  args: { children: 'Submit (enabled when pristine)', ignorePristine: true },
  decorators: [
    (Story) => (
      <Form onSubmit={() => {}}>
        <Story />
      </Form>
    ),
  ],
}

export const EnabledAfterInteraction: Story = {
  args: { children: 'Submit (enabled after interaction)', role: 'button' },
  parameters: { chromatic: { delay: 2000 } },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)

    await step('Enter credentials', async () => {
      const input = await waitFor(() => canvas.getByTestId('email'))
      await userEvent.type(input, 'hi@example.com', { ...stopWhenDetached(input) })
    })
  },
  render: (args) => (
    <Form onSubmit={() => {}}>
      <Text name="email" slotProps={{ htmlInput: { 'data-testid': 'email' } }} />
      <Submit {...args} />
    </Form>
  ),
}
