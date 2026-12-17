/**
 * Assertion tests for Phone — no Chromatic snapshots; visual states live in Phone.stories.tsx.
 */
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, within } from 'storybook/test'

import { Form } from '../Form.tsx'
import { phoneMeta, schema } from './Phone.stories.shared.tsx'
import type { Phone } from './Phone.tsx'

const meta = {
  ...phoneMeta,
  parameters: { ...phoneMeta.parameters, ...Chromatic.behavior },
  title: 'form/phone/Phone',
} satisfies Meta<typeof Phone>
export default meta
type Story = StoryObj<typeof Phone>

export const TextEntry: Story = {
  args: {},
  decorators: [
    (Story) => (
      <Form model={{}} schema={schema}>
        <Story />
      </Form>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const phoneInput = await canvas.findByRole('textbox', { name: 'Phone' })

    await userEvent.click(phoneInput)
    // Use delay to allow the phone formatter to keep up with input
    await userEvent.type(phoneInput, '2125550123', { delay: 50, ...stopWhenDetached(phoneInput) })

    // Validate the formatted display value
    await expect(phoneInput).toHaveValue('(212) 555-0123')
  },
}
