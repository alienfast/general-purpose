import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { number, object } from '@alienfast/validation/base'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'

import { Form } from '../Form.tsx'
import { Money } from './Money.tsx'

const meta: Meta<typeof Money> = {
  args: { label: 'dolla dolla bill yo', name: 'foo' },
  component: Money,
  parameters: Chromatic.xs,
  title: 'form/number/Money',
}
export default meta
type Story = StoryObj<typeof Money>

export const Baseline: Story = {
  args: {},
  decorators: [
    (Story) => (
      <Form>
        <Story />
      </Form>
    ),
  ],
}

export const Prefilled: Story = {
  args: { autoFocus: true },
  decorators: [
    (Story) => (
      <Form model={{ foo: 1100.01 }}>
        <Story />
      </Form>
    ),
  ],
}

export const PrefilledString: Story = {
  args: { autoFocus: true },
  decorators: [
    (Story) => (
      <Form model={{ foo: '2200.02' }}>
        <Story />
      </Form>
    ),
  ],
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
}
