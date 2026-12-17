/**
 * Assertion tests for Select — no Chromatic snapshots; visual states live in Select.stories.tsx.
 */

import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { Stack, useEventCallback } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { type ChangeEvent, useState } from 'react'

import { expect, screen, userEvent, waitFor, within } from 'storybook/test'

import { Spy } from '../Spy.tsx'
import { SelectTemplate, selectMeta } from './Select.stories.shared.tsx'

const meta = {
  ...selectMeta,
  parameters: { ...selectMeta.parameters, ...Chromatic.behavior },
  title: 'form/selection/Select',
} satisfies Meta<typeof SelectTemplate>
export default meta
type Story = StoryObj<typeof SelectTemplate>

/**
 * This is a test to ensure that both the form value and the onChange value are updated
 */
let spyValueAssert: string | undefined
let onChangeValueAssert: string | undefined
export const ValueChange: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)

    await step('Open the select dropdown', async () => {
      const button = await waitFor(() => canvas.getByRole('combobox'))
      await userEvent.click(button) // this works too
      // await userEvent.type(button, 'Enter') // this works too
    })

    await step('Select the option', async () => {
      // rendered through Portal and is not inside the canvas
      // https://stackoverflow.com/a/76367739/2363935
      const listbox = within(await screen.findByRole('listbox'))

      const option = listbox.getByText(/Red/i)
      await userEvent.click(option)
    })

    await waitFor(() => expect(spyValueAssert).toEqual('r'))
    await waitFor(() => expect(onChangeValueAssert).toEqual('r'))
  },
  render: (args) => {
    const [spyValue, setSpyValue] = useState<string | undefined>()
    const [onChangeValue, setOnChangeValue] = useState<string | undefined>()
    const handleChange = useEventCallback((event: ChangeEvent<{ value: string }>) => {
      console.log('handleChange', event.target.value)
      setOnChangeValue(event.target.value)
      onChangeValueAssert = event.target.value
    })
    return (
      <>
        <SelectTemplate {...args} onChange={handleChange}>
          <Spy name="colorSelect">
            {({ value }) => {
              setTimeout(() => setSpyValue(value as unknown as string), 1)
              spyValueAssert = value
              return null
            }}
          </Spy>
        </SelectTemplate>
        <Stack>
          <div>onChange: {onChangeValue}</div>
          <div>Spy value: {spyValue}</div>
        </Stack>
      </>
    )
  },
}
