/**
 * Assertion tests for DialogContentError — no Chromatic snapshots; visual states live in DialogContentError.stories.tsx.
 *
 * Like its spec sibling, this tests a ui package component but uses form components, so it lives here to avoid
 * circular dependencies.
 */
import { DialogContentError } from '@alienfast/ui/dialog/DialogContentError'
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { FORM_ERROR } from 'final-form'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { Form } from '../Form.tsx'
import { Submit } from '../Submit.tsx'
import { Text } from '../text/Text.tsx'

const meta: Meta<typeof DialogContentError> = {
  component: DialogContentError,
  parameters: Chromatic.behavior,
  title: 'ui/Dialog/DialogContentError',
}
export default meta
type Story = StoryObj<typeof DialogContentError>

const FORM_FAILURE_MESSAGE = 'Intentional form failure'

let submitFailedCounter = 0
const submitFailedOnSubmit = () => {
  submitFailedCounter++
  return { [FORM_ERROR]: FORM_FAILURE_MESSAGE }
}

export const SubmitFailed: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)

    await step('Enter credentials', async () => {
      const input = await waitFor(() => canvas.getByTestId('email'))
      await userEvent.type(input, 'hi@example.com', { ...stopWhenDetached(input) })
    })

    await step('Submit form', async () => {
      await userEvent.click(canvas.getByRole('button'))
    })

    await step('Form-level error renders', async () => {
      await waitFor(() => expect(submitFailedCounter).toBeGreaterThan(0))
      // The FORM_ERROR branch is the one real forms use, and the counter alone only proves the handler ran. The spec
      // sibling snapshots only the explicit-children branch, so without this nothing watches the FormSpy wiring.
      await waitFor(() => expect(canvas.getByText(FORM_FAILURE_MESSAGE)).toBeVisible())
    })
  },
  render: () => (
    <Form onSubmit={submitFailedOnSubmit}>
      <Text name="email" slotProps={{ htmlInput: { 'data-testid': 'email' } }} />
      <Submit role="button">
        Submit (disabled after failed submit and should show error below)
      </Submit>
      <DialogContentError />
    </Form>
  ),
}
