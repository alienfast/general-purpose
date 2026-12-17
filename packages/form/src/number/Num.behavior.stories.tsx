/**
 * Assertion tests for Num — no Chromatic snapshots; visual states live in Num.stories.tsx.
 */

import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import { Stack, useEventCallback } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import { Form } from '../Form.tsx'
import type { NumberChangeEvent } from '../internal/NumberInput.tsx'
import { Spy } from '../Spy.tsx'
import { Num } from './Num.tsx'

const meta: Meta<typeof Num> = {
  args: { label: 'Label', name: 'foo' },
  component: Num,
  parameters: Chromatic.behavior,
  title: 'form/number/Num',
}
export default meta
type Story = StoryObj<typeof Num>

let valueChangeIsNumeric: string | number | undefined
export const ValueChangeIsNumeric: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)

    await step('Change number', async () => {
      const input = await waitFor(() => canvas.getByTestId('foo'))
      await userEvent.type(input, '999', { ...stopWhenDetached(input) })
    })

    await waitFor(() => expect(valueChangeIsNumeric).toEqual(999))
    await waitFor(() => expect(typeof valueChangeIsNumeric).toEqual('number'))
  },
  render: (args) => (
    <Form model={{ foo: null }}>
      <Spy name="foo">
        {({ value }) => {
          valueChangeIsNumeric = value
          return null
        }}
      </Spy>
      <Num {...args} slotProps={{ htmlInput: { 'data-testid': 'foo' } }} />
    </Form>
  ),
}

/**
 * This is a test to ensure that both the form value and the onChange value are updated
 */
let spyValueAssert: number | undefined
let onChangeValueAssert: number | null
export const ValueChange: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)

    await step('Change', async () => {
      const input = await waitFor(() => canvas.getByTestId('foo'))
      await waitFor(() => userEvent.type(input, '123', { ...stopWhenDetached(input) }))
    })

    await waitFor(() => expect(spyValueAssert).toEqual(123))
    await waitFor(() => expect(onChangeValueAssert).toEqual(123))
  },
  render: (args) => {
    const [spyValue, setSpyValue] = useState<number | undefined>()
    const [onChangeValue, setOnChangeValue] = useState<number | null>()
    const handleChange = useEventCallback((event: NumberChangeEvent) => {
      console.log('handleChange', event.target.value)
      setOnChangeValue(event.target.value)
      onChangeValueAssert = event.target.value
    })
    return (
      <Form>
        <Spy name="foo">
          {({ value }) => {
            setTimeout(() => setSpyValue(value as unknown as number), 1)

            spyValueAssert = value
            return null
          }}
        </Spy>
        <Num
          {...args}
          slotProps={{ htmlInput: { 'data-testid': 'foo' } }}
          onChange={handleChange}
        />
        <Stack>
          <div>onChange: {onChangeValue}</div>
          <div>Spy value: {spyValue}</div>
        </Stack>
      </Form>
    )
  },
}
