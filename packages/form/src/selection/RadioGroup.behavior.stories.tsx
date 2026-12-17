/**
 * Assertion tests for RadioGroup — no Chromatic snapshots; visual states live in RadioGroup.stories.tsx.
 */

import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { Stack, useEventCallback } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { type ChangeEvent, useState } from 'react'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Form } from '../Form.tsx'
import { Spy } from '../Spy.tsx'
import { colorRadios, radioGroupMeta } from './RadioGroup.stories.shared.tsx'
import { RadioGroup } from './RadioGroup.tsx'

const meta = {
  ...radioGroupMeta,
  parameters: { ...radioGroupMeta.parameters, ...Chromatic.behavior },
  title: 'form/selection/RadioGroup',
} satisfies Meta<typeof RadioGroup>
export default meta
type Story = StoryObj<typeof RadioGroup>

/**
 * This is a test to ensure that both the form value and the onChange value are updated
 */
let spyValueAssert: string | undefined
let onChangeValueAssert: string | undefined
export const ValueChanged: Story = {
  args: {},
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const button = await waitFor(() => canvas.getByRole('radio', { name: 'Orange' }))
    await userEvent.click(button)

    await waitFor(() => expect(spyValueAssert).toEqual('o'))
    await waitFor(() => expect(onChangeValueAssert).toEqual('o'))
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
      <Form>
        <Spy name="radioColor">
          {({ value }) => {
            setTimeout(() => setSpyValue(value as unknown as string), 1)
            spyValueAssert = value
            return null
          }}
        </Spy>
        <RadioGroup {...args} onChange={handleChange}>
          {colorRadios}
        </RadioGroup>
        <Stack>
          <div>onChange: {onChangeValue}</div>
          <div>Spy value: {spyValue}</div>
        </Stack>
      </Form>
    )
  },
}
