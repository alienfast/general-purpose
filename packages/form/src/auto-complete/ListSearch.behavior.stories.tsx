/**
 * Assertion tests for ListSearch — no Chromatic snapshots; visual states live in ListSearch.stories.tsx.
 */

import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import { Stack } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, screen, userEvent, within } from 'storybook/test'

import { Form } from '../Form.tsx'
import { FormValue, listSearchMeta } from './ListSearch.stories.shared.tsx'
import { ListSearch } from './ListSearch.tsx'

const meta = {
  ...listSearchMeta,
  parameters: { ...listSearchMeta.parameters, ...Chromatic.behavior },
  title: 'form/AutoComplete/ListSearch',
} satisfies Meta<typeof ListSearch>
export default meta
type Story = StoryObj<typeof ListSearch>

export const SelectFromDropdown: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const input = await canvas.findByRole('combobox')
    await userEvent.click(input)

    // Type partial match
    await userEvent.type(input, 'Blu', { ...stopWhenDetached(input) })

    // Click the matching option (portal, so use screen)
    const option = await screen.findByRole('option', { name: 'Blue' })
    await userEvent.click(option)

    // Verify selection in form
    const formValue = canvas.getByTestId('form-values')
    await expect(formValue).toHaveTextContent('blue')
  },
  render: (args) => (
    <Form>
      <Stack spacing={1}>
        <FormValue />
        <ListSearch {...args} />
      </Stack>
    </Form>
  ),
}
