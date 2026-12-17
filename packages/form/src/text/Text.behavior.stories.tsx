/**
 * Assertion tests for Text — no Chromatic snapshots; visual states live in Text.stories.tsx.
 */

import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import { object, string } from '@alienfast/validation/base'
import { Stack, useEventCallback } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { type ChangeEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { Form } from '../Form.tsx'
import { Spy } from '../Spy.tsx'
import { Submit } from '../Submit.tsx'
import { Text } from './Text.tsx'

const meta: Meta<typeof Text> = {
  args: { autoFocus: true, name: 'foo' },
  component: Text,
  parameters: Chromatic.behavior,
  title: 'form/text/Text',
}
export default meta
type Story = StoryObj<typeof Text>

// The opt-out for a field that must render no label, even though its name matches a key.
export const NameDerivedSuppressedByEmptyLabel: Story = {
  args: { label: '', name: 'notes' },
  decorators: [
    (Story) => {
      const { t } = useTranslation('test')
      return (
        <Form t={t}>
          <Story />
        </Form>
      )
    },
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByRole('textbox')).toBeInTheDocument()
    })
    expect(canvas.queryByLabelText('Notes')).not.toBeInTheDocument()
  },
}

export const TextEntry: Story = {
  args: { label: 'Name' },
  decorators: [
    (Story) => (
      <Form model={{}} schema={object().shape({ foo: string().nullable() })}>
        <Story />
      </Form>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const input = await canvas.findByRole('textbox', { name: 'Name' })

    await userEvent.click(input)
    await userEvent.type(input, 'Hello World', { ...stopWhenDetached(input) })

    await expect(input).toHaveValue('Hello World')
  },
}

/**
 * This is a test to ensure that both the form value and the onChange value are updated
 */
let spyValueAssert: string | undefined
let onChangeValueAssert: string | undefined
export const ValueChange: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)

    await step('Change', async () => {
      const input = await waitFor(() => canvas.getByTestId('foo'))
      await waitFor(() => userEvent.type(input, 'bar', { ...stopWhenDetached(input) }))
    })

    await waitFor(() => expect(spyValueAssert).toEqual('bar'))
    await waitFor(() => expect(onChangeValueAssert).toEqual('bar'))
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
        <Spy name="foo">
          {({ value }) => {
            setTimeout(() => setSpyValue(value as unknown as string), 1)
            spyValueAssert = value
            return null
          }}
        </Spy>
        <Text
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

let staleSubmitErrorCount = 0
const staleSubmitErrorOnSubmit = () => {
  staleSubmitErrorCount++
  return { foo: 'Server rejected this value' }
}

/** A server-attributed submitError stays on the input until the value changes since the last submit — not just until any value changes at all. */
export const SubmitErrorClearsOnEdit: Story = {
  args: {},
  decorators: [
    (Story) => (
      <Form onSubmit={staleSubmitErrorOnSubmit}>
        <Story />
        <Submit>Submit</Submit>
      </Form>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    staleSubmitErrorCount = 0

    const input = await canvas.findByRole('textbox')
    await userEvent.type(input, 'first attempt', { ...stopWhenDetached(input) })
    await userEvent.click(canvas.getByRole('button', { name: /submit/i }))
    await waitFor(() => expect(staleSubmitErrorCount).toBeGreaterThan(0))
    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'))
    expect(canvas.getByText('Server rejected this value')).toBeVisible()

    await userEvent.type(input, ' edited', { ...stopWhenDetached(input) })
    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'false'))
    expect(canvas.queryByText('Server rejected this value')).toBeNull()
  },
}
