import { Chromatic } from '@alienfast/ui/test/Chromatic'
// biome-ignore lint/style/noRestrictedImports: Storybook demo — raw MUI Grid scaffolds the tooltip-placement examples; @alienfast/ui/Layout's opinionated spacing/size defaults would change the demo layout.
import { Box, Button, Grid } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { SinglePurposeContainer } from '../single-purpose/SinglePurposeContainer.tsx'
import { Tooltip } from './Tooltip.tsx'

const meta = {
  component: Tooltip,
  parameters: Chromatic.lg,

  title: 'ui/Tooltip',
} satisfies Meta<typeof Tooltip>

export default meta
type Story = StoryObj<typeof Tooltip>

export const Positioned: Story = {
  render: () => (
    <SinglePurposeContainer inheritLayout={false}>
      <Box sx={{ width: 500 }}>
        <Grid container sx={{ justifyContent: 'center' }}>
          <Grid>
            <Tooltip title="Add" placement="top-start">
              <Button>top-start</Button>
            </Tooltip>
            <Tooltip title="Add" placement="top">
              <Button>top</Button>
            </Tooltip>
            <Tooltip title="Add" placement="top-end">
              <Button>top-end</Button>
            </Tooltip>
          </Grid>
        </Grid>
        <Grid container sx={{ justifyContent: 'center' }}>
          <Grid size={6}>
            <Tooltip title="Add" placement="left-start">
              <Button>left-start</Button>
            </Tooltip>
            <br />
            <Tooltip title="Add" placement="left">
              <Button>left</Button>
            </Tooltip>
            <br />
            <Tooltip title="Add" placement="left-end">
              <Button>left-end</Button>
            </Tooltip>
          </Grid>
          <Grid container size={6} sx={{ alignItems: 'flex-end', flexDirection: 'column' }}>
            <Grid>
              <Tooltip title="Add" placement="right-start">
                <Button>right-start</Button>
              </Tooltip>
            </Grid>
            <Grid>
              <Tooltip title="Add" placement="right">
                <Button>right</Button>
              </Tooltip>
            </Grid>
            <Grid>
              <Tooltip title="Add" placement="right-end">
                <Button>right-end</Button>
              </Tooltip>
            </Grid>
          </Grid>
        </Grid>
        <Grid container sx={{ justifyContent: 'center' }}>
          <Grid>
            <Tooltip title="Add" placement="bottom-start">
              <Button>bottom-start</Button>
            </Tooltip>
            <Tooltip title="Add" placement="bottom">
              <Button>bottom</Button>
            </Tooltip>
            <Tooltip title="Add" placement="bottom-end">
              <Button>bottom-end</Button>
            </Tooltip>
          </Grid>
        </Grid>
      </Box>
    </SinglePurposeContainer>
  ),
}
