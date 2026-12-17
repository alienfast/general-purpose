import { Chromatic } from '@alienfast/ui/test/Chromatic'
import DashboardOutlined from '@mui/icons-material/DashboardOutlined'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { NavButton } from './NavButton.tsx'

const meta: Meta<typeof NavButton> = {
  component: NavButton,
  parameters: Chromatic.xs,
  title: 'ui/Nav/NavButton',
}
export default meta
type Story = StoryObj<typeof NavButton>

export const Default: Story = () => <NavButton>This is a nav button</NavButton>

Default.storyName = 'default'

export const Active: Story = () => <NavButton to="/">This is an active path nav button</NavButton>

Active.storyName = 'active'

export const _Icon: Story = () => (
  <NavButton Icon={DashboardOutlined}>This is a nav button with icon</NavButton>
)

_Icon.storyName = 'icon'

export const IconActive: Story = () => (
  <NavButton to="/" Icon={DashboardOutlined}>
    This is an active path nav button with icon
  </NavButton>
)

IconActive.storyName = 'icon active'
