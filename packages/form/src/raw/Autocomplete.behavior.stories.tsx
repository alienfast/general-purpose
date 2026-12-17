/**
 * Assertion tests for the raw Autocomplete — no Chromatic snapshots; visual states live in Autocomplete.stories.tsx.
 */
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, screen, userEvent, within } from 'storybook/test'
import { typeIntoCombobox } from '../test/typeIntoCombobox.ts'
import { type AutocompleteStory, autocompleteMeta } from './Autocomplete.stories.shared.tsx'

const meta = {
  ...autocompleteMeta,
  parameters: { ...autocompleteMeta.parameters, ...Chromatic.behavior },
  title: 'form/raw/Autocomplete',
} satisfies Meta<typeof AutocompleteStory>

export default meta
type Story = StoryObj<typeof meta>

export const TypeAndBackspace: Story = {
  args: {},
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const input = await typeIntoCombobox(canvas, 'Green')

    // Verify typed value
    let inputCaption = await canvas.findByText(/Input:/)
    await expect(inputCaption).toHaveTextContent('"Green"')

    // Hit backspace twice to get "Gree"
    await userEvent.keyboard('{Backspace}{Backspace}', stopWhenDetached(input))

    // Verify value after backspace
    inputCaption = await canvas.findByText(/Input:/)
    await expect(inputCaption).toHaveTextContent('"Gre"')
  },
}

export const SelectFromDropdown: Story = {
  args: {},
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const input = await canvas.findByRole('combobox')
    await userEvent.click(input)

    // Type partial match
    await userEvent.type(input, 'Blu', { ...stopWhenDetached(input) })

    // Click the matching option (portal, so use screen)
    const option = await screen.findByRole('option', { name: 'Blue' })
    await userEvent.click(option)

    // Verify selection
    const selectedCaption = await canvas.findByText(/Selected:/)
    await expect(selectedCaption).toHaveTextContent('"label":"Blue"')
  },
}
