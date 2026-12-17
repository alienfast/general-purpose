import type { Canvas } from '@alienfast/ui/test/Canvas'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import { userEvent } from 'storybook/test'

/** One home for the guarded type that opens a combobox, so the guard cannot drift between copies. `canvas` must be the play's `within(canvasElement)`. */
export const typeIntoCombobox = async (canvas: Canvas, text: string): Promise<HTMLElement> => {
  const input = await canvas.findByRole('combobox')
  await userEvent.click(input)
  await userEvent.type(input, text, { ...stopWhenDetached(input) })
  return input
}
