import { boolean, object } from '@alienfast/validation/base'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'

import { checkboxMeta, type SelectionGroupTemplate } from './Checkbox.stories.shared.tsx'

const meta = {
  ...checkboxMeta,
  title: 'form/selection/Checkbox',
} satisfies Meta<typeof SelectionGroupTemplate>
export default meta
type Story = StoryObj<typeof SelectionGroupTemplate>

export const Baseline: Story = { args: {} }

export const Row: Story = { args: { row: true } }

export const Prefilled: Story = { args: { model: { Orange: true, Yellow: true } } }

export const RequiredValidation: Story = {
  args: {
    schema: object().shape({ Orange: boolean().required(), Red: boolean(), Yellow: boolean() }),
  },
}
