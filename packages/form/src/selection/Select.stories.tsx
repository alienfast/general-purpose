import { object, string } from '@alienfast/validation/base'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'

import { type SelectTemplate, selectMeta } from './Select.stories.shared.tsx'

const meta = {
  ...selectMeta,
  title: 'form/selection/Select',
} satisfies Meta<typeof SelectTemplate>
export default meta
type Story = StoryObj<typeof SelectTemplate>

export const Baseline: Story = { args: {} }

export const Prefilled: Story = { args: { model: { colorSelect: 'o' } } }

export const Disabled: Story = { args: { disabled: true } }

export const RequiredValidation: Story = {
  args: {
    model: {},
    schema: object().shape({ colorSelect: string().oneOf(['r', 'o', 'y']).required() }),
  },
}
