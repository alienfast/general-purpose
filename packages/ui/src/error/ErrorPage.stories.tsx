import { Chromatic } from '@alienfast/ui/test/Chromatic'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { fn } from 'storybook/test'

import { ErrorPage } from './ErrorPage.tsx'

const error = new Error('This is a fake error.')

const meta = {
  args: { error },
  component: ErrorPage,
  parameters: Chromatic.multi,
  title: 'ui/Error/ErrorPage',
} satisfies Meta<typeof ErrorPage>

export default meta
type Story = StoryObj<typeof meta>

export const NoEventId: Story = {
  name: 'no eventId',
}

export const WithEventId: Story = {
  args: { eventId: '52614ee3c03541dbab12cc2bbfaffa1f', onContactSupport: fn() },
  name: 'with eventId',
}
