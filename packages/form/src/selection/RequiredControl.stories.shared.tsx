/**
 * Scaffolding and plays shared by Checkbox's and Switch's behavior stories for a single boolean field whose rule can fail: both controls
 * show the field's message on the same terms, so the matrix is written once here and each file mounts it with its own control and role.
 * The name deliberately misses main.ts's story globs — see .claude/rules/storybook.md § Story taxonomy.
 */

import type { Canvas } from '@alienfast/ui/test/Canvas'
import { boolean, object } from '@alienfast/validation/base'
import { FormControlLabel, Stack } from '@mui/material'
import type { ComponentType, ReactElement } from 'react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { Form } from '../Form.tsx'

type ControlRole = 'checkbox' | 'switch'

export interface RequiredControlStoryProps {
  /** The plain MUI control the field wraps, rendered unwrapped as the height a field with no message must still match. */
  bare: ReactElement
  Control: ComponentType<{ name: string }>
  /** `'unruled'` swaps in a field whose schema can never fail. */
  rule: 'required' | 'unruled'
}

const SCHEMAS = {
  required: object({ agree: boolean().oneOf([true], 'required').required() }),
  unruled: object({ agree: boolean() }),
}

/**
 * The control sits in its own slot, with a focusable element below it so a tab visits and then blurs it. A bare MUI label stands beside it as the
 * height a control with no message must still match.
 */
export const RequiredControlStory = ({ bare, Control, rule }: RequiredControlStoryProps) => (
  <Form schema={SCHEMAS[rule]}>
    <Stack>
      <div data-testid="slot-field">
        <Control name="agree" />
      </div>
      <button type="button">below</button>
      <div data-testid="slot-bare">
        <FormControlLabel control={bare} label="agree" />
      </div>
    </Stack>
  </Form>
)

const PLACEMENT_SCHEMA = object({
  agree: boolean().oneOf([true], 'required').required(),
  agreeInBlock: boolean().oneOf([true], 'required').required(),
})

/**
 * The control beside a bare MUI label twice over: as direct children of a spaced `Stack`, the parent most dialogs put a field in, which
 * zeroes the margins of its direct children, and as inline siblings in a plain block, which leaves them in force. The label the control
 * draws must land where the bare one does under both.
 */
export const RequiredControlInParents = ({
  bare,
  Control,
}: Omit<RequiredControlStoryProps, 'rule'>) => (
  <Form schema={PLACEMENT_SCHEMA}>
    <Stack data-testid="stack-parent">
      <Control name="agree" />
      <FormControlLabel control={bare} data-testid="bare-label" label="agree" />
    </Stack>
    <div data-testid="block-framed">
      <Control name="agreeInBlock" />
      <span data-testid="framed-next">next</span>
    </div>
    <div data-testid="block-bare">
      <FormControlLabel control={bare} label="agree" />
      <span data-testid="bare-next">next</span>
    </div>
  </Form>
)

interface PlayArgs {
  canvasElement: HTMLElement
  role: ControlRole
}

const MESSAGE = /is required/i

const controlAndCanvas = async ({ canvasElement, role }: PlayArgs) => {
  const canvas = within(canvasElement)
  // The control under test always precedes the bare MUI control a story renders for comparison.
  const [control] = await canvas.findAllByRole(role)
  return { canvas, control }
}

/** Focus the control, then move focus off it: final-form marks the field touched on that blur. */
const visit = async () => {
  await userEvent.tab()
  await userEvent.tab()
}

const expectMessage = async (canvas: Canvas, control: HTMLElement) => {
  await waitFor(() => expect(canvas.getByText(MESSAGE)).toBeVisible())
  await expect(control).toHaveAccessibleDescription(MESSAGE)
  await expect(control).toHaveAttribute('aria-invalid', 'true')
  await expect(canvas.getByText(MESSAGE)).toHaveClass('Mui-error')
}

export const playLeftUntickedShowsMessage = async (args: PlayArgs) => {
  const { canvas, control } = await controlAndCanvas(args)
  await visit()
  await expectMessage(canvas, control)
}

export const playTickedThenUntickedShowsMessage = async (args: PlayArgs) => {
  const { canvas, control } = await controlAndCanvas(args)
  await userEvent.click(control)
  await userEvent.click(control)
  await expect(control).not.toBeChecked()
  await userEvent.tab()
  await expectMessage(canvas, control)
  // The `oneOf` default wording must not leak through.
  await expect(canvas.queryByText(/must be one/i)).toBeNull()
}

export const playTickingClearsMessage = async (args: PlayArgs) => {
  const { canvas, control } = await controlAndCanvas(args)
  await visit()
  await expectMessage(canvas, control)
  await userEvent.click(control)
  await waitFor(() => expect(canvas.queryByText(MESSAGE)).toBeNull())
  await expect(control).not.toHaveAttribute('aria-invalid', 'true')
}

export const playNeverVisitedShowsNothing = async (args: PlayArgs) => {
  const { canvas, control } = await controlAndCanvas(args)
  await expect(canvas.queryByText(MESSAGE)).toBeNull()
  await expect(control).not.toHaveAttribute('aria-invalid', 'true')
}

/** A control with no message to show holds no helper line, and is no taller than the same label with nothing around it. */
export const playTakesNoExtraHeight = async (args: PlayArgs) => {
  const { canvas } = await controlAndCanvas(args)
  const field = canvas.getByTestId('slot-field')
  const bare = canvas.getByTestId('slot-bare')
  await expect(field.querySelector('[data-test="HelperText"]')).toBeNull()
  await expect(field.getBoundingClientRect().height).toBe(bare.getBoundingClientRect().height)
}

const labelOf = (control: HTMLElement) => {
  const label = control.closest('.MuiFormControlLabel-root')
  if (label == null) throw new Error('The control is not inside a FormControlLabel')
  return label
}

export const playLabelSitsWhereTheBareLabelDoes = async ({ canvasElement, role }: PlayArgs) => {
  const canvas = within(canvasElement)

  // The control under test precedes the bare MUI control beside it.
  const [stackControl] = within(canvas.getByTestId('stack-parent')).getAllByRole(role)
  const inStack = labelOf(stackControl).getBoundingClientRect()
  const bareInStack = canvas.getByTestId('bare-label').getBoundingClientRect()
  await expect(inStack.left).toBe(bareInStack.left)
  await expect(inStack.width).toBe(bareInStack.width)
  await expect(inStack.height).toBe(bareInStack.height)

  // Outside a `Stack` the margins are in force, so the framed label and what follows it must keep the bare label's left edge and gap.
  const framed = labelOf(
    within(canvas.getByTestId('block-framed')).getByRole(role),
  ).getBoundingClientRect()
  const bare = labelOf(
    within(canvas.getByTestId('block-bare')).getByRole(role),
  ).getBoundingClientRect()
  await expect(framed.left).toBe(bare.left)
  const framedGap = canvas.getByTestId('framed-next').getBoundingClientRect().left - framed.right
  const bareGap = canvas.getByTestId('bare-next').getBoundingClientRect().left - bare.right
  await expect(framedGap).toBe(bareGap)
}
