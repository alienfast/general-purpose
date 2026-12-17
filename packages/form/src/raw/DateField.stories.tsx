import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { type DateFieldStory, dateFieldMeta } from './DateField.stories.shared.tsx'

const meta = {
  ...dateFieldMeta,
  title: 'form/raw/DateField',
} satisfies Meta<typeof DateFieldStory>

export default meta
type Story = StoryObj<typeof meta>

export const Prefilled: Story = {
  args: {
    model: '01-01-2017',
  },
}

export const NullValue: Story = {
  args: {
    model: null,
  },
}
