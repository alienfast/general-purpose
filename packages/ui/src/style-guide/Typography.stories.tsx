import { Chromatic } from '@alienfast/ui/test/Chromatic'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { TypographyShowcase } from './TypographyShowcase.tsx'

const meta: Meta = {
  component: TypographyShowcase,
  parameters: Chromatic.xs,
  title: 'style-guide/Typography',
}
export default meta

type Story = StoryObj

export const All: Story = {
  render: () => <TypographyShowcase />,
}
