import { expect, waitFor, within } from 'storybook/test'

export interface ChipColorCase {
  backgroundColor: string
  color: string
  label: string
}

/**
 * Asserts each labelled MUI Chip's rendered fill/text color, so a palette edit that repaints a chip becomes a hard
 * interaction failure in Chromatic rather than a visual diff someone must eyeball. The label span reports a
 * transparent background and inherits `color`, so fill has to be read off the `.MuiChip-root` ancestor.
 */
export async function assertChipColors(
  canvasElement: HTMLElement,
  cases: readonly ChipColorCase[],
) {
  const canvas = within(canvasElement)
  for (const { backgroundColor, color, label } of cases) {
    const root = (await canvas.findByText(label)).closest('.MuiChip-root')
    if (!root) throw new Error(`no .MuiChip-root ancestor for "${label}"`)
    await waitFor(() => {
      expect(getComputedStyle(root).backgroundColor).toBe(backgroundColor)
      expect(getComputedStyle(root).color).toBe(color)
    })
  }
}
