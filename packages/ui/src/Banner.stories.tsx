import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { Caption } from '@alienfast/ui/typo'
import NotificationImportantOutlined from '@mui/icons-material/NotificationImportantOutlined'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { Banner } from './Banner.tsx'

const meta: Meta<typeof Banner> = {
  component: Banner,
  parameters: Chromatic.lg,
  title: 'ui/Banner',
}
export default meta
type Story = StoryObj<typeof Banner>

export const Basic: Story = () => (
  <Banner Icon={NotificationImportantOutlined}>
    This is some content <Caption>with an embedded caption typo</Caption> and some continuing text
    to see what happens when it gets really long on mobile.
  </Banner>
)

Basic.storyName = 'basic'
