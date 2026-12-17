/**
 * Assertion tests for Submit — no Chromatic snapshots; visual states live in Submit.stories.tsx.
 */

import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { FORM_ERROR } from 'final-form'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { Form } from './Form.tsx'
import { Submit } from './Submit.tsx'
import { Text } from './text/Text.tsx'

const meta: Meta<typeof Submit> = {
  component: Submit,
  parameters: Chromatic.behavior,
  title: 'form/Submit',
}
export default meta
type Story = StoryObj<typeof Submit>

let submitFailedCounter = 0
// The second press fails on a registered field, every other press at the form level: a refusal of either shape must leave Submit pressable.
const submitFailedOnSubmit = () => {
  submitFailedCounter++
  return submitFailedCounter === 2
    ? { email: 'Intentional field failure' }
    : { [FORM_ERROR]: 'Intentional form failure' }
}

/** Submit never waits after a failed submit, whether the handler refused at the form level (press 1) or on a registered field (press 2). */
export const SubmitFailed: Story = {
  args: { children: 'Submit (enabled after failed submit)', role: 'button' },
  play: async ({ canvasElement, step }) => {
    submitFailedCounter = 0
    const canvas = within(canvasElement)

    await step('Enter credentials', async () => {
      const input = await waitFor(() => canvas.getByTestId('email'))
      await userEvent.type(input, 'hi@example.com', { ...stopWhenDetached(input) })
    })

    await step('Submit failed form', async () => {
      await userEvent.click(canvas.getByRole('button'))
      await waitFor(() => expect(submitFailedCounter).toBe(1))
    })

    await step('Submit again with no edit', async () => {
      await waitFor(() => expect(canvas.getByRole('button')).toBeEnabled())
      await userEvent.click(canvas.getByRole('button'))
      await waitFor(() => expect(submitFailedCounter).toBe(2))
    })

    await step('Submit stays enabled after a field-bound failure', async () => {
      await waitFor(() => expect(canvas.getByRole('button')).toBeEnabled())
    })

    await step('Submit again after the field-bound failure', async () => {
      await userEvent.click(canvas.getByRole('button'))
      await waitFor(() => expect(submitFailedCounter).toBe(3))
    })
  },
  render: (args) => (
    <Form onSubmit={submitFailedOnSubmit}>
      <Text name="email" slotProps={{ htmlInput: { 'data-testid': 'email' } }} />
      <Submit {...args} />
    </Form>
  ),
}
