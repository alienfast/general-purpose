import { Chromatic } from '@alienfast/ui/test/Chromatic'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { PaletteShowcase } from './PaletteShowcase.tsx'

const meta: Meta = {
  parameters: Chromatic.lg,
  title: 'style-guide/Palette',
}
export default meta

type Story = StoryObj

export const All: Story = {
  render: () => <PaletteShowcase />,
}
