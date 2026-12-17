import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { number, object } from '@alienfast/validation/base'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'

import { Form } from '../Form.tsx'
import { Percentage } from './Percentage.tsx'

const meta: Meta<typeof Percentage> = {
  args: { label: 'Label', name: 'foo' },
  component: Percentage,
  parameters: Chromatic.xs,
  title: 'form/number/Percentage',
}
export default meta
type Story = StoryObj<typeof Percentage>

export const Baseline: Story = {
  args: {},
  decorators: [
    (Story) => (
      <Form>
        <Story />
      </Form>
    ),
  ],
  name: 'baseline',
}

export const Prefilled: Story = {
  args: { autoFocus: true },
  decorators: [
    (Story) => (
      <Form model={{ foo: 33452.34 }}>
        <Story />
      </Form>
    ),
  ],
  name: 'prefilled',
}

export const RequiredValidation: Story = {
  decorators: [
    (Story) => {
      return (
        <Form model={{}} schema={object().shape({ foo: number().required() })}>
          <Story />
        </Form>
      )
    },
  ],
  name: 'required - validation',
}
