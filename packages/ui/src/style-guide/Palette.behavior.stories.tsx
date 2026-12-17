/**
 * Assertion tests for the style-guide Palette — no Chromatic snapshots; the swatches live in Palette.stories.tsx. Pins that `success.main` clears the
 * WCAG 1.4.3 4.5:1 text threshold as a fill under a white label, as text on white and as text on `success.light`, so a lightened `success.main` cannot
 * quietly fall below it.
 */

import { Chromatic } from '@alienfast/ui/test/Chromatic'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, within } from 'storybook/test'
import { Button } from '../button/Button.tsx'
import { contrast, WCAG_AA_TEXT } from '../test/wcagContrast.ts'
import { P } from '../typo/index.tsx'

const meta: Meta = {
  parameters: { ...Chromatic.behavior },
  title: 'style-guide/Palette',
}
export default meta

type Story = StoryObj

// The outlined chip is transparent, so it and the tint text each sit on an opaque surface of their own that the play reads the background from.
export const SuccessClearsTextContrast: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)

    await step('contained button label on its fill', async () => {
      const button = canvas.getByRole('button', { name: 'Confirmed' })
      const style = getComputedStyle(button)
      await expect(contrast(style.color, style.backgroundColor)).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT,
      )
    })

    await step('outlined chip label on white', async () => {
      const label = canvas.getByText('Active')
      const surface = canvas.getByRole('region', { name: 'white surface' })
      await expect(
        contrast(getComputedStyle(label).color, getComputedStyle(surface).backgroundColor),
      ).toBeGreaterThanOrEqual(WCAG_AA_TEXT)
    })

    await step('text on the success tint', async () => {
      const text = canvas.getByText('Paid in full')
      const tint = canvas.getByRole('region', { name: 'tint surface' })
      await expect(
        contrast(getComputedStyle(text).color, getComputedStyle(tint).backgroundColor),
      ).toBeGreaterThanOrEqual(WCAG_AA_TEXT)
    })
  },
  render: () => (
    <>
      <Button color="success" variant="contained">
        Confirmed
      </Button>
      <Box aria-label="white surface" component="section" sx={{ bgcolor: 'common.white' }}>
        <Chip color="success" label="Active" variant="outlined" />
      </Box>
      <Box aria-label="tint surface" component="section" sx={{ bgcolor: 'success.light' }}>
        <P sx={{ color: 'success.main' }}>Paid in full</P>
      </Box>
    </>
  ),
}
