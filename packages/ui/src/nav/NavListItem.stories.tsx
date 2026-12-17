import { Chromatic } from '@alienfast/ui/test/Chromatic'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'

import { NavButton } from './NavButton.tsx'
import { NavListItem } from './NavListItem.tsx'

const meta: Meta<typeof NavListItem> = {
  component: NavListItem,
  parameters: Chromatic.xs,
  title: 'ui/Nav/NavListItem',
}
export default meta
type Story = StoryObj<typeof NavListItem>

export const Children: Story = () => <NavListItem>This is a NavListItem</NavListItem>

Children.storyName = 'children'

export const WButtonDefault: Story = () => (
  <NavListItem>
    <NavButton>This is an nav button</NavButton>
  </NavListItem>
)

WButtonDefault.storyName = 'w/Button default'

export const WButtonActive: Story = () => (
  <NavListItem>
    <NavButton to="/">This is an active path nav button</NavButton>
  </NavListItem>
)

WButtonActive.storyName = 'w/Button active'
