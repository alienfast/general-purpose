import { Logger } from '@alienfast/logger'
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { Stack } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useEffect } from 'react'

import { Button } from './button/Button.tsx'
import { eventBus } from './EventBus.tsx'
// import { userEvent, waitFor, within } from 'storybook/test'
import { NotificationCenter, notificationQueue } from './NotificationCenter.tsx'

const log = Logger.get('NotificationCenter.stories')

const triggerMassiveAttack = () => {
  let i = 0
  while (i++ < 5) {
    const message = `Message ${i}`
    eventBus.emit('notification', {
      action: 'Undo',
      message,
      onAction: () => {
        log.info('Action called for ', message)
      },
    })
  }
}
const meta: Meta<typeof NotificationCenter> = {
  args: {},
  component: NotificationCenter,
  decorators: [
    (Story) => {
      notificationQueue.length = 0
      return <Story />
    },
  ],
  parameters: Chromatic.lg,
  title: 'ui/NotificationCenter',
}
export default meta
type Story = StoryObj<typeof NotificationCenter>

export const Samples: Story = {
  args: {},
  decorators: [
    (Story) => (
      <>
        <Story />
        <Stack>
          <Button variant="outlined" emit={{ notification: { message: 'Notification one' } }}>
            One
          </Button>
          <Button variant="outlined" emit={{ notification: { message: 'Notification two' } }}>
            Two
          </Button>
          <Button
            variant="outlined"
            emit={{
              notification: {
                action: 'Undo',
                message: 'Notification with action',
                onAction: () => {
                  log.info('Action called')
                },
              },
            }}
          >
            Action
          </Button>
          <Button variant="outlined" onClick={triggerMassiveAttack}>
            Massive Attack
          </Button>
          <Button
            variant="outlined"
            emit={{
              notification: {
                action: 'Undo',
                delay: 1000,
                message: 'Delayed notification',
                onAction: () => {
                  log.info('Action called')
                },
              },
            }}
          >
            Delay
          </Button>
        </Stack>
      </>
    ),
  ],
}

export const Notification: Story = {
  args: {},
  decorators: [
    (Story) => {
      useEffect(() => {
        eventBus.emit('notification', { duration: null, message: 'This is a notification' })
      }, [])
      return <Story />
    },
  ],
}
export const NotificationWithAction: Story = {
  args: {},
  decorators: [
    (Story) => {
      useEffect(() => {
        eventBus.emit('notification', {
          action: 'Undo',
          duration: null,
          message: 'This is a notification with action',
          onAction: () => {
            log.info('Action called')
          },
        })
      }, [])
      return <Story />
    },
  ],
}

export const SeverityError: Story = {
  args: {},
  decorators: [
    (Story) => {
      useEffect(() => {
        eventBus.emit('notification', {
          duration: null,
          message: 'Something went wrong. Please try again.',
          severity: 'error',
        })
      }, [])
      return <Story />
    },
  ],
}

export const SeverityWarning: Story = {
  args: {},
  decorators: [
    (Story) => {
      useEffect(() => {
        eventBus.emit('notification', {
          duration: null,
          message: 'Your session is about to expire.',
          severity: 'warning',
        })
      }, [])
      return <Story />
    },
  ],
}

export const SeverityInfo: Story = {
  args: {},
  decorators: [
    (Story) => {
      useEffect(() => {
        eventBus.emit('notification', {
          duration: null,
          message: 'A new version is available.',
          severity: 'info',
        })
      }, [])
      return <Story />
    },
  ],
}

export const SeverityErrorWithAction: Story = {
  args: {},
  decorators: [
    (Story) => {
      useEffect(() => {
        eventBus.emit('notification', {
          action: 'Retry',
          duration: null,
          message: 'Mutation failed: server returned an error.',
          onAction: () => {
            log.info('Retry called')
          },
          severity: 'error',
        })
      }, [])
      return <Story />
    },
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
