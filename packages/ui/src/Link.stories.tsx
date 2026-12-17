import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { H1 } from '@alienfast/ui/typo'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
// import { userEvent, waitFor, within } from 'storybook/test'
import { Link } from './Link.tsx'

const meta: Meta<typeof Link> = { component: Link, parameters: Chromatic.xs, title: 'ui/Link' }
export default meta
type Story = StoryObj<typeof Link>

export const Default: Story = { args: { children: 'This is a link' } }

export const InheritTypo: Story = {
  args: { children: 'This is a link inherits H1 typo from outer' },
  decorators: [
    (Story) => (
      <H1>
        <Story />
      </H1>
    ),
  ],
}

// export const Interaction: Story = {
//   play: async ({ canvasElement }) => {
//     const canvas = within(canvasElement)
//     const icon = await waitFor(() => canvas.getByTestId('icon-photo'))

//     await userEvent.hover(icon)
//     // userEvent.unhover(icon)
//     // fireEvent.mouseOver(icon)
//   },
// }
