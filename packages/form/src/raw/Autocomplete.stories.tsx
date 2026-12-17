import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { type AutocompleteStory, autocompleteMeta } from './Autocomplete.stories.shared.tsx'

const meta = {
  ...autocompleteMeta,
  title: 'form/raw/Autocomplete',
} satisfies Meta<typeof AutocompleteStory>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {
  args: {},
}

export const Prefilled: Story = {
  args: {
    model: 'Red',
  },
}
