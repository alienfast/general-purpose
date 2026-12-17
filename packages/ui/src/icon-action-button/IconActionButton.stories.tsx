import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { P } from '@alienfast/ui/typo'
import { IconButton, type IconButtonProps, Stack } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { ACTION_BUTTON_MAP } from '../list/ActionButtons.tsx'
import { ForwardIconActionButton, MoreIconActionButton } from './index.ts'

const meta = {
  component: IconButton,
  parameters: Chromatic.options('xs', { delay: 500 }),
  title: 'ui/IconActionButton',
} satisfies Meta<typeof IconButton>

export default meta
type Story = StoryObj<typeof meta>

// Derived from ACTION_BUTTON_MAP rather than hand-listed, so a new action type shows up here — and in this story's
// Chromatic capture — without anyone remembering to add it. The two buttons that are not action types are appended.
const allButtons: Array<[string, typeof MoreIconActionButton]> = [
  ...Object.entries(ACTION_BUTTON_MAP),
  ['forward', ForwardIconActionButton],
  ['more', MoreIconActionButton],
]

const allColors: Array<IconButtonProps['color']> = ['default', 'primary', 'secondary', 'inherit']

const AllButtons = ({ hoverOnly }: { hoverOnly?: boolean }) => (
  <Stack>
    {allColors.map((color) => (
      <Stack key={color} spacing={1}>
        <P>{color}</P>
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
          {allButtons.map(([name, ActionButton]) => (
            <ActionButton
              key={name}
              id={`${name}-${color}`}
              onClick={() => {}}
              color={color}
              hoverOnly={hoverOnly}
            />
          ))}
        </Stack>
      </Stack>
    ))}
  </Stack>
)

export const Colors: Story = {
  name: 'colors',
  render: () => <AllButtons />,
}

export const HoverOnly: Story = {
  name: 'hoverOnly',
  render: () => <AllButtons hoverOnly />,
}
