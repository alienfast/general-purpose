import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { Card, CardActions, CardContent, CardHeader } from '../card/index.tsx'
import { Chromatic } from '../test/Chromatic.ts'
import { Caption } from '../typo/index.tsx'

const meta = {
  component: Card,
  parameters: Chromatic.xs,
  title: 'style-guide/Card',
} satisfies Meta<typeof Card>

export default meta
type Story = StoryObj<typeof meta>

const ContentPlaceholder = () => (
  <Box sx={{ bgcolor: 'grey.200', borderRadius: 1, height: 200, width: 1 }} />
)

export const WithCardHeader: Story = {
  render: () => (
    <Card>
      <CardHeader
        title="Card Title"
        action={
          <Button size="small" color="inherit" variant="outlined">
            Action
          </Button>
        }
      />
      <CardContent>
        <ContentPlaceholder />
      </CardContent>
    </Card>
  ),
}

export const WithCardHeaderAndActions: Story = {
  render: () => (
    <Card>
      <CardHeader
        title="Card Title"
        action={
          <Button size="small" color="inherit" variant="outlined">
            Action
          </Button>
        }
      />
      <CardContent>
        <ContentPlaceholder />
      </CardContent>
      <CardActions>
        <Button>Cancel</Button>
        <Button variant="contained">Save</Button>
      </CardActions>
    </Card>
  ),
}

export const ContentOnly: Story = {
  render: () => (
    <Card>
      <CardContent>
        <ContentPlaceholder />
      </CardContent>
    </Card>
  ),
}

export const All: Story = {
  render: () => (
    <Stack>
      <Caption>CardHeader + CardContent</Caption>
      <Card>
        <CardHeader
          title="Card Title"
          action={
            <Button size="small" color="inherit" variant="outlined">
              Action
            </Button>
          }
        />
        <CardContent>
          <ContentPlaceholder />
        </CardContent>
      </Card>

      <Caption>CardHeader + CardContent + CardActions</Caption>
      <Card>
        <CardHeader
          title="Card Title"
          action={
            <Button size="small" color="inherit" variant="outlined">
              Action
            </Button>
          }
        />
        <CardContent>
          <ContentPlaceholder />
        </CardContent>
        <CardActions>
          <Button>Cancel</Button>
          <Button variant="contained">Save</Button>
        </CardActions>
      </Card>

      <Caption>CardContent only (no header)</Caption>
      <Card>
        <CardContent>
          <ContentPlaceholder />
        </CardContent>
      </Card>
    </Stack>
  ),
}
