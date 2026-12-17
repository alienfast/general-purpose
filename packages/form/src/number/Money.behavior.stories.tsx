/**
 * Assertion tests for Money — no Chromatic snapshots; visual states live in Money.stories.tsx.
 */
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test'

import { Form } from '../Form.tsx'
import { Money } from './Money.tsx'

const meta: Meta<typeof Money> = {
  args: { label: 'dolla dolla bill yo', name: 'foo' },
  component: Money,
  parameters: Chromatic.behavior,
  title: 'form/number/Money',
}
export default meta
type Story = StoryObj<typeof Money>

/**
 * Money defaults to two fixed decimals: entering `0.5` and tabbing off pads the field to `$0.50`.
 */
export const FormatsCentsOnBlur: Story = {
  decorators: [
    (Story) => (
      <Form>
        <Story />
      </Form>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('textbox')

    // fireEvent.change drives react-number-format's onChange (userEvent.type doesn't commit here)
    fireEvent.change(input, { target: { value: '0.5' } })
    // Tab off the field to trigger the blur that pads to two decimals
    await userEvent.tab()

    await waitFor(() => expect(input).toHaveValue('$0.50'))
  },
}
