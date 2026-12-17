import { P } from '@alienfast/ui/typo'
import { number, object, string } from '@alienfast/validation/base'
import { FormControlLabel, Radio } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { IntegerValue } from '../coercion/index.ts'
import { Form } from '../Form.tsx'
import { colorRadios, radioGroupMeta } from './RadioGroup.stories.shared.tsx'
import { RadioGroup, type RadioGroupProps } from './RadioGroup.tsx'
import { UncontrolledRadioGroup } from './UncontrolledRadioGroup.tsx'

const meta = {
  ...radioGroupMeta,
  title: 'form/selection/RadioGroup',
} satisfies Meta<typeof RadioGroup>
export default meta
type Story = StoryObj<typeof RadioGroup>

const colorSchema = object().shape({ radioColor: string().oneOf(['r', 'o', 'g']) })

export const Baseline: Story = {
  args: {},
  render: (args) => (
    <Form schema={colorSchema}>
      <RadioGroup {...args}>{colorRadios}</RadioGroup>
    </Form>
  ),
}

export const Prefilled: Story = {
  args: { hint: 'Model orange' },
  render: (args) => (
    <Form model={{ radioColor: 'o' }} schema={colorSchema}>
      <RadioGroup {...args}>{colorRadios}</RadioGroup>
    </Form>
  ),
}

export const Row: Story = {
  args: { row: true },
  render: (args) => (
    <Form schema={colorSchema}>
      <RadioGroup {...args}>{colorRadios}</RadioGroup>
    </Form>
  ),
}

export const RowNoLabel: Story = {
  args: { label: undefined, row: true },
  render: (args) => (
    <Form schema={colorSchema}>
      <RadioGroup {...args}>{colorRadios}</RadioGroup>
    </Form>
  ),
}

/**
 * Integer value coercion
 */
const pizzaSchema = object().shape({ toppingId: number().required() })

const toppings = [
  { id: 1, label: 'Black olives' },
  { id: 2, label: 'Green peppers' },
  { id: 3, label: 'Mushrooms' },
]

const IntegerRadioGroup = ({
  newOnly = false,
  ...args
}: RadioGroupProps & { newOnly?: boolean }) => (
  <RadioGroup
    {...IntegerValue}
    {...args}
    name="toppingId"
    label="Choose a topping"
    hint={
      newOnly
        ? 'Should be pre-selected'
        : 'Should be an integer value in the model or null for new, Black olives checked'
    }
  >
    {!newOnly &&
      toppings.map((topping) => (
        <FormControlLabel
          control={<Radio />}
          key={topping.id}
          value={topping.id.toString()}
          label={topping.label}
        />
      ))}
    <FormControlLabel control={<Radio />} key={''} value={''} label="New topping" />
  </RadioGroup>
)

export const Integer: Story = {
  args: {},
  render: (args) => (
    <Form model={{ toppingId: 1 }} schema={pizzaSchema}>
      <IntegerRadioGroup {...args} />
    </Form>
  ),
}

export const IntegerNewSelected: Story = {
  args: {},
  render: (args) => (
    <Form model={{ toppingId: null }} schema={pizzaSchema}>
      <IntegerRadioGroup {...args} newOnly />
    </Form>
  ),
}

/**
 * Integer value coercion in uncontrolled component
 */
export const IntegerUncontrolled: Story = {
  args: {},
  render: (args) => {
    const Uncontrolled = () => {
      const [toppingId, setToppingId] = useState<number | null>(1)

      // No `<Form>` here: the uncontrolled group works without a FormContext.
      return (
        <>
          <P>toppingId: {toppingId === null ? 'null' : toppingId}</P>
          <UncontrolledRadioGroup
            {...args}
            onChange={(_e, value) => setToppingId(IntegerValue.parse(value, 'toppingId'))}
            name="toppingId"
            label="Choose a topping (uncontrolled)"
            hint="Should be an integer value in the model or null for new, Black olives checked"
            value={toppingId ? toppingId.toString() : ''}
          >
            {toppings.map((topping) => (
              <FormControlLabel
                control={<Radio />}
                key={topping.id}
                value={topping.id.toString()}
                label={topping.label}
              />
            ))}
            <FormControlLabel control={<Radio />} key={''} value={''} label="New topping" />
          </UncontrolledRadioGroup>
        </>
      )
    }
    return <Uncontrolled />
  },
}
