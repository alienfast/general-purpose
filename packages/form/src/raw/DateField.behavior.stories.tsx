/**
 * Assertion tests for the raw DateField — no Chromatic snapshots; visual states live in DateField.stories.tsx.
 */
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, within } from 'storybook/test'
import { type DateFieldStory, dateFieldMeta } from './DateField.stories.shared.tsx'

const meta = {
  ...dateFieldMeta,
  parameters: { ...dateFieldMeta.parameters, ...Chromatic.behavior },
  title: 'form/raw/DateField',
} satisfies Meta<typeof DateFieldStory>

export default meta
type Story = StoryObj<typeof meta>

export const TextEntry: Story = {
  args: {
    model: undefined,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // MUI X DateField uses spinbuttons for each date section
    const monthInput = await canvas.findByRole('spinbutton', { name: 'Month' })

    // Focus the month field and type the full date using keyboard
    // MUI X auto-advances between sections, so we just type continuously
    await userEvent.click(monthInput)
    await userEvent.keyboard('12102025', stopWhenDetached(monthInput))

    // Validate the displayed value
    const valueCaption = await canvas.findByText(/Value:/)
    await expect(valueCaption).toHaveTextContent('12-10-2025')
  },
}
