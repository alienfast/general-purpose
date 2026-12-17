/**
 * Assertion tests for Switch — no Chromatic snapshots; visual states live in Switch.stories.tsx.
 */

import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { Switch as MuiSwitch, Stack, useEventCallback } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { type ChangeEvent, useState } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import { Spy } from '../Spy.tsx'
import {
  playLabelSitsWhereTheBareLabelDoes,
  playLeftUntickedShowsMessage,
  playNeverVisitedShowsNothing,
  playTakesNoExtraHeight,
  playTickedThenUntickedShowsMessage,
  playTickingClearsMessage,
  RequiredControlInParents,
  RequiredControlStory,
} from './RequiredControl.stories.shared.tsx'
import { SelectionGroupTemplate, switchMeta } from './Switch.stories.shared.tsx'
import { Switch } from './Switch.tsx'

const meta = {
  ...switchMeta,
  parameters: { ...switchMeta.parameters, ...Chromatic.behavior },
  title: 'form/selection/Switch',
} satisfies Meta<typeof SelectionGroupTemplate>
export default meta
type Story = StoryObj<typeof SelectionGroupTemplate>

/**
 * This is a test to ensure that both the form value and the onChange value are updated
 */
let spyValueAssert: boolean | undefined
let onChangeValueAssert: string | undefined
export const ValueChanged: Story = {
  args: {},
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)

    const checkboxes = await waitFor(() => canvas.getAllByRole('switch'))
    // console.log('checkboxes', checkboxes)

    await step('Check Orange box', async () => {
      await userEvent.click(checkboxes[1])
    })

    await waitFor(() => expect(spyValueAssert).toEqual(true))
    await waitFor(() => expect(onChangeValueAssert).toEqual('on')) // I know, wierd right?
  },
  render: (args) => {
    const [spyValue, setSpyValue] = useState<string | undefined>()
    const [onChangeValue, setOnChangeValue] = useState<string | undefined>()
    const handleChange = useEventCallback((event: ChangeEvent<{ value: string }>) => {
      // console.log('handleChange', event.target.value)
      setOnChangeValue(event.target.value)
      onChangeValueAssert = event.target.value
    })
    return (
      <SelectionGroupTemplate {...args} onChange={handleChange as unknown as any}>
        <Spy name="Orange">
          {({ value }) => {
            // console.log('setSpyValue', value)
            setTimeout(() => setSpyValue(value as unknown as string), 1)
            spyValueAssert = value
            return null
          }}
        </Spy>
        <Stack>
          <div>onChange: {onChangeValue}</div>
          <div>Spy value: {String(spyValue)}</div>
        </Stack>
      </SelectionGroupTemplate>
    )
  },
}

const renderRequiredSwitch = () => (
  <RequiredControlStory bare={<MuiSwitch />} Control={Switch} rule="required" />
)

export const RequiredSwitchLeftOffShowsMessage: Story = {
  play: ({ canvasElement }) => playLeftUntickedShowsMessage({ canvasElement, role: 'switch' }),
  render: renderRequiredSwitch,
}

export const RequiredSwitchToggledOnThenOffShowsMessage: Story = {
  play: ({ canvasElement }) =>
    playTickedThenUntickedShowsMessage({ canvasElement, role: 'switch' }),
  render: renderRequiredSwitch,
}

export const RequiredSwitchTogglingOnClearsMessage: Story = {
  play: ({ canvasElement }) => playTickingClearsMessage({ canvasElement, role: 'switch' }),
  render: renderRequiredSwitch,
}

export const RequiredSwitchNeverVisitedShowsNothing: Story = {
  play: ({ canvasElement }) => playNeverVisitedShowsNothing({ canvasElement, role: 'switch' }),
  render: renderRequiredSwitch,
}

export const RequiredSwitchWithNoMessageTakesNoExtraHeight: Story = {
  play: ({ canvasElement }) => playTakesNoExtraHeight({ canvasElement, role: 'switch' }),
  render: renderRequiredSwitch,
}

export const UnruledSwitchTakesNoExtraHeight: Story = {
  play: ({ canvasElement }) => playTakesNoExtraHeight({ canvasElement, role: 'switch' }),
  render: () => <RequiredControlStory bare={<MuiSwitch />} Control={Switch} rule="unruled" />,
}

/**
 * Wrapped for its message, the control's label still lands where a bare label does, both as a direct child of a spaced `Stack` and beside it in a plain block.
 */
export const RequiredSwitchLabelKeepsTheBareLabelPlace: Story = {
  play: ({ canvasElement }) =>
    playLabelSitsWhereTheBareLabelDoes({ canvasElement, role: 'switch' }),
  render: () => <RequiredControlInParents bare={<MuiSwitch />} Control={Switch} />,
}
