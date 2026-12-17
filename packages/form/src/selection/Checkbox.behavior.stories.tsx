/**
 * Assertion tests for Checkbox — no Chromatic snapshots; visual states live in Checkbox.stories.tsx.
 */

import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { array, boolean, object, string } from '@alienfast/validation/base'
import { Checkbox as MuiCheckbox, Stack, useEventCallback } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'

import { type ChangeEvent, useState } from 'react'
import { FormSpy } from 'react-final-form'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { Form, type FormProps } from '../Form.tsx'
import { Spy } from '../Spy.tsx'
import { checkboxMeta, SelectionGroupTemplate } from './Checkbox.stories.shared.tsx'
import { Checkbox, type CheckboxProps } from './Checkbox.tsx'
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
import { SelectionGroup } from './SelectionGroup.tsx'

const meta = {
  ...checkboxMeta,
  parameters: { ...checkboxMeta.parameters, ...Chromatic.behavior },
  title: 'form/selection/Checkbox',
} satisfies Meta<typeof SelectionGroupTemplate>
export default meta
type Story = StoryObj<typeof SelectionGroupTemplate>

/**
 * This is a test to ensure that both the form value and the onChange value are updated
 */
let spyValueAssert: boolean | undefined
let onChangeValueAssert: boolean | undefined
export const ValueChanged: Story = {
  args: {},
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)

    const checkboxes = await waitFor(() => canvas.getAllByRole('checkbox'))
    // console.log('checkboxes', checkboxes)

    await step('Check Orange box', async () => {
      await userEvent.click(checkboxes[1])
    })

    await waitFor(() => expect(spyValueAssert).toEqual(true))
    await waitFor(() => expect(onChangeValueAssert).toEqual(true))
  },
  render: (args) => {
    const [spyValue, setSpyValue] = useState<boolean | undefined>()
    const [onChangeValue, setOnChangeValue] = useState<boolean | undefined>()
    const handleChange = useEventCallback((event: ChangeEvent<HTMLInputElement>) => {
      console.log('handleChange', event.target.checked)
      setOnChangeValue(event.target.checked)
      onChangeValueAssert = event.target.checked
    })
    return (
      <SelectionGroupTemplate {...args} onChange={handleChange as unknown as any}>
        <Spy name="Orange">
          {({ value }) => {
            setTimeout(() => setSpyValue(value as boolean), 1)
            spyValueAssert = value as boolean
            return null
          }}
        </Spy>
        <Stack>
          <div>onChange: {String(onChangeValue)}</div>
          <div>Spy value: {String(spyValue)}</div>
        </Stack>
      </SelectionGroupTemplate>
    )
  },
}

type PlayStep = Parameters<NonNullable<Story['play']>>[0]['step']

const COLORS = ['red', 'green', 'blue'] as const

const ValueCheckboxGroup = ({
  isEqual,
  model,
}: {
  isEqual?: CheckboxProps['isEqual']
  model?: FormProps['model']
}) => (
  <Form model={model}>
    {COLORS.map((color) => (
      <Checkbox isEqual={isEqual} key={color} label={color} name="colors" value={color} />
    ))}
    <FormSpy subscription={{ pristine: true }}>
      {({ pristine }) => <span data-testid="pristine">{String(pristine)}</span>}
    </FormSpy>
  </Form>
)

/**
 * Asserts the checked-then-unchecked states of a value-mode group: the intermediate selection reads dirty (so the arm is not
 * vacuous), and a selection returned to its initial members reads pristine.
 */
const toggleAndExpectPristine = async (
  canvasElement: HTMLElement,
  step: PlayStep,
  color: (typeof COLORS)[number],
) => {
  const canvas = within(canvasElement)
  const box = await canvas.findByRole('checkbox', { name: color })
  const pristine = canvas.getByTestId('pristine')
  await waitFor(() => expect(pristine).toHaveTextContent('true'))

  await step(`Toggle ${color}`, async () => {
    await userEvent.click(box)
    await waitFor(() => expect(pristine).toHaveTextContent('false'))
  })

  await step(`Toggle ${color} back`, async () => {
    await userEvent.click(box)
    await waitFor(() => expect(pristine).toHaveTextContent('true'))
  })
}

/**
 * A selection emptied back to its initial empty array is pristine, though react-final-form built a new array on every toggle.
 */
export const ValueSelectionEmptiedAgainReadsPristine: Story = {
  play: async ({ canvasElement, step }) => {
    await toggleAndExpectPristine(canvasElement, step, 'red')
  },
  render: () => <ValueCheckboxGroup model={{ colors: [] }} />,
}

/**
 * Re-checking a member after unchecking it leaves the array in a different order than the initial one, which is still the
 * same selection.
 */
export const ValueSelectionReorderedReadsPristine: Story = {
  play: async ({ canvasElement, step }) => {
    await toggleAndExpectPristine(canvasElement, step, 'red')
  },
  render: () => <ValueCheckboxGroup model={{ colors: ['red', 'green'] }} />,
}

/**
 * A field with no initial value starts `undefined`, which reads as the empty selection once checked and unchecked.
 */
export const ValueSelectionWithoutInitialValueReadsPristine: Story = {
  play: async ({ canvasElement, step }) => {
    await toggleAndExpectPristine(canvasElement, step, 'red')
  },
  render: () => <ValueCheckboxGroup />,
}

const sameOrder = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * A caller's own `isEqual` replaces the set comparison: under an order-sensitive comparator, the reordered selection that
 * `ValueSelectionReorderedReadsPristine` reads as pristine stays dirty.
 */
export const CallerIsEqualOverridesSetComparison: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const box = await canvas.findByRole('checkbox', { name: 'red' })
    const pristine = canvas.getByTestId('pristine')
    await waitFor(() => expect(pristine).toHaveTextContent('true'))

    await userEvent.click(box)
    await waitFor(() => expect(box).not.toBeChecked())
    await userEvent.click(box)
    await waitFor(() => expect(box).toBeChecked())

    await waitFor(() => expect(pristine).toHaveTextContent('false'))
  },
  render: () => <ValueCheckboxGroup isEqual={sameOrder} model={{ colors: ['red', 'green'] }} />,
}

const renderRequiredBox = () => (
  <RequiredControlStory bare={<MuiCheckbox />} Control={Checkbox} rule="required" />
)

/**
 * A required box that is focused and left unticked shows the field's message once it is visited.
 */
export const RequiredBoxLeftUntickedShowsMessage: Story = {
  play: ({ canvasElement }) => playLeftUntickedShowsMessage({ canvasElement, role: 'checkbox' }),
  render: renderRequiredBox,
}

/**
 * A box ticked and then unticked holds `false`, which reaches `oneOf` rather than `required`: the message still reads "is required".
 */
export const RequiredBoxTickedThenUntickedShowsMessage: Story = {
  play: ({ canvasElement }) =>
    playTickedThenUntickedShowsMessage({ canvasElement, role: 'checkbox' }),
  render: renderRequiredBox,
}

export const RequiredBoxTickingClearsMessage: Story = {
  play: ({ canvasElement }) => playTickingClearsMessage({ canvasElement, role: 'checkbox' }),
  render: renderRequiredBox,
}

export const RequiredBoxNeverVisitedShowsNothing: Story = {
  play: ({ canvasElement }) => playNeverVisitedShowsNothing({ canvasElement, role: 'checkbox' }),
  render: renderRequiredBox,
}

/**
 * A required box holds no blank line for its message: in a list it would read as a gap under that one box.
 */
export const RequiredBoxWithNoMessageTakesNoExtraHeight: Story = {
  play: ({ canvasElement }) => playTakesNoExtraHeight({ canvasElement, role: 'checkbox' }),
  render: renderRequiredBox,
}

/**
 * A box whose rule cannot fail renders exactly the bare label it always did: no reserved line, no extra height.
 */
export const UnruledBoxTakesNoExtraHeight: Story = {
  play: ({ canvasElement }) => playTakesNoExtraHeight({ canvasElement, role: 'checkbox' }),
  render: () => <RequiredControlStory bare={<MuiCheckbox />} Control={Checkbox} rule="unruled" />,
}

const siblingRuleSchema = object({
  agree: boolean().when('need', ([need], rule) =>
    need ? rule.oneOf([true], 'required').required() : rule,
  ),
  need: boolean(),
})

/**
 * A box whose rule a sibling turns on can fail only while that sibling is ticked: the unresolved schema reports a rule that cannot, so the
 * box has to follow the live values to show the message.
 */
export const BoxWhoseRuleASiblingTurnsOnShowsMessage: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const [need, agree] = await canvas.findAllByRole('checkbox')
    await expect(agree.closest('[data-test="SelectionFrame"]')).toBeNull()
    await userEvent.click(need)
    await userEvent.tab()
    await userEvent.tab()

    await waitFor(() => expect(canvas.getByText(/is required/i)).toBeVisible())
    // Turning the rule on wraps the box in its frame, which remounts the input.
    const [, framed] = canvas.getAllByRole('checkbox')
    await expect(framed.closest('[data-test="SelectionFrame"]')).not.toBeNull()
    await expect(framed).toHaveAccessibleDescription(/is required/i)
  },
  render: () => (
    <Form schema={siblingRuleSchema}>
      <Checkbox label="need" name="need" />
      <Checkbox label="agree" name="agree" />
    </Form>
  ),
}

/**
 * A group's label highlights while one of its boxes has focus, and a box framed for its message still passes that focus on.
 */
export const FocusOnARequiredBoxHighlightsTheGroupLabel: Story = {
  args: {
    schema: object({ Orange: boolean().required(), Red: boolean(), Yellow: boolean() }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const label = canvas.getByText('Choose colors')
    const orange = canvas.getByRole('checkbox', { name: 'Orange' })
    await expect(orange.closest('[data-test="SelectionFrame"]')).not.toBeNull()
    await expect(label).not.toHaveClass('Mui-focused')
    await userEvent.tab()
    await userEvent.tab()
    await expect(orange).toHaveFocus()
    await expect(label).toHaveClass('Mui-focused')
  },
}

const oneColorSchema = object({ colors: array().of(string().required()).min(1, 'required') })

// The field sits at a nested path, the shape an array row's group has.
const nestedColorSchema = object({
  entities: array().of(object({ roles: array().of(string().required()).min(1, 'required') })),
})

/** Value-mode boxes naming one field, in a group naming the same field, with a focusable element after them. */
const ValueGroupHarness = ({
  fieldName,
  model,
  schema,
}: {
  fieldName: string
  model?: FormProps['model']
  schema: FormProps['schema']
}) => (
  <Form model={model} schema={schema}>
    <div data-testid="colors-group">
      <SelectionGroup label="Colors" name={fieldName}>
        {COLORS.map((color) => (
          <Checkbox key={color} label={color} name={fieldName} value={color} />
        ))}
      </SelectionGroup>
    </div>
    <button data-testid="after" type="button">
      after
    </button>
  </Form>
)

const playVisitedEmptyGroupShowsOneMessage: NonNullable<Story['play']> = async ({
  canvasElement,
}) => {
  const canvas = within(canvasElement)
  const boxes = await canvas.findAllByRole('checkbox')
  const after = canvas.getByTestId('after')
  const group = canvas.getByRole('group', { name: 'Colors' })

  // Before the visit the group has its reserved line and nothing to say.
  await expect(canvas.queryByText(/is required/i)).toBeNull()
  await expect(group).not.toHaveAccessibleDescription(/is required/i)
  const belowBefore = after.getBoundingClientRect().top

  await userEvent.click(boxes[0])
  await userEvent.click(boxes[0])
  await expect(boxes[0]).not.toBeChecked()
  await userEvent.tab()
  await userEvent.tab()
  await userEvent.tab()
  await userEvent.tab()

  await waitFor(() => expect(canvas.getAllByText(/is required/i)).toHaveLength(1))
  const message = canvas.getByText(/is required/i)
  const wrapper = canvas.getByTestId('colors-group')
  await expect(wrapper).toContainElement(message)
  for (const box of boxes) {
    await expect(wrapper.contains(box)).toBe(true)
    await expect(box.closest('label')).not.toContainElement(message)
  }
  await expect(message).toHaveClass('Mui-error')
  await expect(group).toHaveAccessibleDescription(/is required/i)
  await expect(after.getBoundingClientRect().top).toBe(belowBefore)
}

/**
 * Value-mode boxes share one field: its message belongs to the group, shown once under it and never under each box.
 */
export const ValueGroupVisitedEmptyShowsOneMessageUnderTheGroup: Story = {
  play: playVisitedEmptyGroupShowsOneMessage,
  render: () => <ValueGroupHarness fieldName="colors" schema={oneColorSchema} />,
}

/**
 * final-form keys a form's `touched` by the whole field name rather than nesting it, so a group at a nested path reads its visit by that key.
 */
export const NestedValueGroupVisitedEmptyShowsOneMessageUnderTheGroup: Story = {
  play: playVisitedEmptyGroupShowsOneMessage,
  render: () => (
    <ValueGroupHarness
      fieldName="entities[0].roles"
      model={{ entities: [{ roles: [] }] }}
      schema={nestedColorSchema}
    />
  ),
}

/**
 * Wrapped for its message, the control's label still lands where a bare label does, both as a direct child of a spaced `Stack` and beside it in a plain block.
 */
export const RequiredBoxLabelKeepsTheBareLabelPlace: Story = {
  play: ({ canvasElement }) =>
    playLabelSitsWhereTheBareLabelDoes({ canvasElement, role: 'checkbox' }),
  render: () => <RequiredControlInParents bare={<MuiCheckbox />} Control={Checkbox} />,
}

/** A group whose rule a sibling turns on: its message shows once visited empty, though the unresolved rule cannot fail. */
const conditionalColorSchema = object({
  colors: array()
    .of(string().required())
    .when('need', ([need], rule) => (need ? rule.min(1, 'required') : rule)),
  need: boolean(),
})

/**
 * The group's rule is a `.when()` on a sibling box, so whether the group can fail is decided by the live values, never by the schema read
 * on its own.
 */
export const ConditionalGroupRuleTurnedOnShowsMessage: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('checkbox', { name: 'need' }))
    for (let i = 0; i < 4; i++) await userEvent.tab()

    await waitFor(() => expect(canvas.getAllByText(/is required/i)).toHaveLength(1))
    await expect(canvas.getByRole('group')).toHaveAccessibleDescription(/is required/i)
  },
  render: () => (
    <Form schema={conditionalColorSchema}>
      <Checkbox label="need" name="need" />
      <SelectionGroup name="colors">
        {COLORS.map((color) => (
          <Checkbox key={color} label={color} name="colors" value={color} />
        ))}
      </SelectionGroup>
      <button type="button">after</button>
    </Form>
  ),
}

const unruledColorSchema = object({ colors: array().of(string().required()) })

const SwappedSchemaGroup = () => {
  const [ruled, setRuled] = useState(false)
  return (
    <Form schema={ruled ? oneColorSchema : unruledColorSchema}>
      <button onClick={() => setRuled(true)} type="button">
        add rule
      </button>
      <SelectionGroup name="colors">
        {COLORS.map((color) => (
          <Checkbox key={color} label={color} name="colors" value={color} />
        ))}
      </SelectionGroup>
      <button type="button">after</button>
    </Form>
  )
}

/**
 * A `<Form>` can swap its schema while a group is mounted: a group that could not fail at its first render still shows the message the
 * new rule produces.
 */
export const GroupWhoseFormSwapsToARuledSchemaShowsMessage: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: 'add rule' }))
    const [red] = await canvas.findAllByRole('checkbox')
    await userEvent.click(red)
    await userEvent.click(red)
    await expect(red).not.toBeChecked()
    for (let i = 0; i < 3; i++) await userEvent.tab()

    await waitFor(() => expect(canvas.getAllByText(/is required/i)).toHaveLength(1))
    await expect(canvas.getByRole('group')).toHaveAccessibleDescription(/is required/i)
  },
  render: () => <SwappedSchemaGroup />,
}
