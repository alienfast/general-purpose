import { Chromatic } from '@alienfast/ui/test/Chromatic'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'

import { PersonAvatar } from './PersonAvatar.tsx'

const meta: Meta<typeof PersonAvatar> = {
  component: PersonAvatar,
  parameters: Chromatic.options('xs', {}),
  title: 'ui/PersonAvatar',
}
export default meta
type Story = StoryObj<typeof PersonAvatar>

const person = { firstName: 'Jane', lastName: 'Doe' }

export const Initials: Story = { render: () => <PersonAvatar person={person} /> }

export const Letter: Story = { render: () => <PersonAvatar person={person} type="letter" /> }

export const Icon: Story = { render: () => <PersonAvatar person={person} type="icon" /> }

export const Sizes: Story = {
  render: () => (
    <div>
      <PersonAvatar person={person} size={20} />
      <PersonAvatar person={person} />
      <PersonAvatar person={person} size={60} />
      <PersonAvatar person={person} type="letter" size={20} />
      <PersonAvatar person={person} type="letter" />
      <PersonAvatar person={person} type="letter" size={60} />
      <PersonAvatar person={person} type="icon" size={20} />
      <PersonAvatar person={person} type="icon" />
      <PersonAvatar person={person} type="icon" size={60} />
    </div>
  ),
}
