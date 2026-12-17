/**
 * Pins that a declared width floor yields to MUI's paper gutters instead of overflowing them, and steps down below its own breakpoint.
 *
 * A declared floor `X` applies every standard floor from `sm` through `X`, each from its own `up(<bp>)` and clamped to the viewport minus
 * MUI's 32px paper margin per side. So for the 64px just above any one of them the paper fills the viewport minus the gutters rather than
 * the full floor. The band arms sit inside that band — under the default `scroll="paper"`, and once under `scroll="body"`, whose container
 * clips horizontal overflow. The step arms sit below `X`, where the largest standard floor reached applies instead (an `xl` floor at 1440
 * renders at the `lg` step), and an undeclared dialog pins that the default `sm` floor is unchanged. One more arm sits above the band,
 * where the floor still exceeds the `maxWidth` cap. Each selects a viewport named in `DIALOG_VIEWPORTS` per story through
 * `globals.viewport`, and asserts `window.innerWidth` first so an unresolved viewport (addon-vitest silently falls back to 1200x900) fails
 * by name.
 *
 * One export per arm rather than one matrix: the viewport is a mount-level global, so each width is a structurally different mount.
 *
 * Also the home of the `disableCloseWhilePending` close-guard, per storybook.md § A shared mechanism is pinned once: Escape and outside clicks are
 * refused while it holds and honored once it clears. A host keeps a wiring arm proving it passes its pending state in; `expectDismissalRefused` is the
 * helper for one.
 *
 * And the home of the focus-loss repair: while the dialog is open, the focused control being unmounted (a body swap) or disabled (a Submit pending its
 * mutation) must leave focus on the dialog's own Paper, named by its title, rather than the body or MUI's unnamed `.MuiDialog-container` (where the focus
 * trap's 50ms poll recovers to), unless the new content focused one of its own controls. The arms watch the container for a native focus event over a
 * dwell longer than that poll, which only the immediate repair passes; `ControlledDialog`'s swap arms are its wiring. A focus that lands on the container
 * anyway is moved to the Paper, and a removal that fires no focusout is repaired by the observer.
 *
 * No spec sibling: this file asserts geometry, nearly all of it at widths Chromatic never renders, and close behavior, which has no visual state.
 */

import { Button, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import type { Breakpoint } from '@mui/material/styles'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, fireEvent, fn, screen, userEvent, waitFor } from 'storybook/test'
import type { Viewport, ViewportMap } from 'storybook/viewport'
import { Chromatic } from '../test/Chromatic.ts'
import { clickOutsideDialog, expectDismissalRefused } from '../test/expectDismissalRefused.ts'
import { requireElement } from '../test/requireElement.ts'
import { stopWhenDetached } from '../test/stopWhenDetached.ts'
import { B1 } from '../typo/index.tsx'
import { Dialog, type DialogProps } from './Dialog.tsx'
import { type DialogMinWidth, useDialogMinWidth } from './useDialogMinWidth.ts'

const HEIGHT = 900

const viewport = (width: number): Viewport => ({
  name: `${width}x${HEIGHT}`,
  styles: { height: `${HEIGHT}px`, width: `${width}px` },
  type: 'desktop',
})

const DIALOG_VIEWPORTS: ViewportMap = {
  w630: viewport(630),
  w930: viewport(930),
  w1024: viewport(1024),
  w1100: viewport(1100),
  w1230: viewport(1230),
  w1440: viewport(1440),
  w1536: viewport(1536),
  w1550: viewport(1550),
  w1599: viewport(1599),
  w1700: viewport(1700),
}

// MUI's `.MuiDialog-paper` margin, per side: the gutter the paper keeps from the viewport edge.
const PAPER_MARGIN = 32
const SUBPIXEL = 0.5

interface FloorDialogProps {
  /** Floor declared by the caller through the wrapper's prop. */
  minWidth?: Breakpoint
  /** Floor declared by the dialog's content through `useDialogMinWidth`. */
  contentMinWidth?: DialogMinWidth
  scroll?: DialogProps['scroll']
}

const FloorContent = ({ contentMinWidth }: { contentMinWidth?: DialogMinWidth }) => {
  useDialogMinWidth(contentMinWidth)
  return (
    <>
      <DialogTitle>Floor</DialogTitle>
      <DialogContent>
        <B1>Narrow content</B1>
      </DialogContent>
    </>
  )
}

const FloorDialog = ({ contentMinWidth, minWidth, scroll }: FloorDialogProps) => (
  <Dialog open minWidth={minWidth} scroll={scroll}>
    <FloorContent contentMinWidth={contentMinWidth} />
  </Dialog>
)

const meta: Meta<typeof FloorDialog> = {
  component: FloorDialog,
  parameters: { ...Chromatic.behavior, viewport: { options: DIALOG_VIEWPORTS } },
  title: 'ui/dialog/Dialog',
}

export default meta
type Story = StoryObj<typeof FloorDialog>

async function measurePaper(innerWidth: number) {
  expect(window.innerWidth).toBe(innerWidth)
  return (await screen.findByRole('dialog')).getBoundingClientRect()
}

function expectGuttersKept(rect: DOMRect) {
  // The paper keeps MUI's 32px margin on both sides, so a floor wider than the viewport minus the margins must give way to them.
  expect(rect.left).toBeGreaterThanOrEqual(PAPER_MARGIN - SUBPIXEL)
  expect(window.innerWidth - rect.right).toBeGreaterThanOrEqual(PAPER_MARGIN - SUBPIXEL)
}

async function expectPaperFillsViewportMinusGutters(innerWidth: number) {
  const rect = await measurePaper(innerWidth)
  expectGuttersKept(rect)
  expect(rect.width).toBeCloseTo(innerWidth - 2 * PAPER_MARGIN, 0)
}

export const XlFloorAtLowerEdge: Story = {
  args: { minWidth: 'xl' },
  globals: { viewport: { value: 'w1536' } },
  play: () => expectPaperFillsViewportMinusGutters(1536),
}

export const XlFloorMidBand: Story = {
  args: { minWidth: 'xl' },
  globals: { viewport: { value: 'w1550' } },
  play: () => expectPaperFillsViewportMinusGutters(1550),
}

export const XlFloorUpperBand: Story = {
  args: { minWidth: 'xl' },
  globals: { viewport: { value: 'w1599' } },
  play: () => expectPaperFillsViewportMinusGutters(1599),
}

export const SmFloorInBand: Story = {
  globals: { viewport: { value: 'w630' } },
  play: () => expectPaperFillsViewportMinusGutters(630),
}

export const MdFloorInBand: Story = {
  args: { minWidth: 'md' },
  globals: { viewport: { value: 'w930' } },
  play: () => expectPaperFillsViewportMinusGutters(930),
}

export const LgFloorInBand: Story = {
  args: { minWidth: 'lg' },
  globals: { viewport: { value: 'w1230' } },
  play: () => expectPaperFillsViewportMinusGutters(1230),
}

export const XlFloorFromContentInBand: Story = {
  args: { contentMinWidth: 'xl' },
  globals: { viewport: { value: 'w1550' } },
  play: () => expectPaperFillsViewportMinusGutters(1550),
}

// `scroll="body"` start-aligns an overflowing paper inside a container that hides horizontal overflow, so an unclamped floor loses its right edge.
export const XlFloorScrollBodyMidBand: Story = {
  args: { minWidth: 'xl', scroll: 'body' },
  globals: { viewport: { value: 'w1550' } },
  play: () => expectPaperFillsViewportMinusGutters(1550),
}

// Below its breakpoint a raised floor steps down through the standard sizes: 1440 is past `lg` (1200) and short of `xl` (1536), so the `lg` step applies.
export const XlFloorBelowBreakpointStepsToLg: Story = {
  args: { minWidth: 'xl' },
  globals: { viewport: { value: 'w1440' } },
  play: async () => {
    const rect = await measurePaper(1440)
    expectGuttersKept(rect)
    expect(rect.width).toBeCloseTo(1200, 0)
  },
}

// 1024 is past `md` (900) and short of `lg`, so the `md` step applies.
export const LgFloorBelowBreakpointStepsToMd: Story = {
  args: { minWidth: 'lg' },
  globals: { viewport: { value: 'w1024' } },
  play: async () => {
    const rect = await measurePaper(1024)
    expectGuttersKept(rect)
    expect(rect.width).toBeCloseTo(900, 0)
  },
}

// 930 is 30px past `md`, so the `md` step is itself clamped to the viewport minus the gutters (866, not 900), as `MdFloorInBand` pins for `md`.
export const LgFloorJustAboveMdFillsViewport: Story = {
  args: { minWidth: 'lg' },
  globals: { viewport: { value: 'w930' } },
  play: () => expectPaperFillsViewportMinusGutters(930),
}

// 630 is short of `md`, so only the `sm` step is in force, clamped to the viewport minus the gutters (566, not 600).
export const LgFloorBelowMdStepsToSm: Story = {
  args: { minWidth: 'lg' },
  globals: { viewport: { value: 'w630' } },
  play: () => expectPaperFillsViewportMinusGutters(630),
}

// The content-declared channel folds into the same effective floor, so it steps down identically.
export const LgFloorFromContentBelowBreakpointStepsToMd: Story = {
  args: { contentMinWidth: 'lg' },
  globals: { viewport: { value: 'w1100' } },
  play: async () => {
    const rect = await measurePaper(1100)
    expectGuttersKept(rect)
    expect(rect.width).toBeCloseTo(900, 0)
  },
}

// An undeclared dialog keeps only the default `sm` floor at every width past it, however wide the viewport.
export const UndeclaredStaysAtSm: Story = {
  globals: { viewport: { value: 'w1440' } },
  play: async () => {
    const rect = await measurePaper(1440)
    expect(rect.width).toBeCloseTo(600, 0)
  },
}

// Above the band the floor still exceeds the default `maxWidth="lg"` cap on purpose: a dialog may declare an `xl` floor to be wider than lg.
export const XlFloorAboveBandExceedsLgCap: Story = {
  args: { minWidth: 'xl' },
  globals: { viewport: { value: 'w1700' } },
  play: async () => {
    const rect = await measurePaper(1700)
    expectGuttersKept(rect)
    expect(rect.width).toBeCloseTo(1536, 0)
    expect(rect.width).toBeGreaterThan(1200)
  },
}

interface PendingDialogProps {
  onClose: NonNullable<DialogProps['onClose']>
}

const PendingDialog = ({ onClose }: PendingDialogProps) => {
  const [pending, setPending] = useState(true)
  return (
    <Dialog open disableCloseWhilePending={pending} onClose={onClose}>
      <DialogTitle>Saving</DialogTitle>
      <DialogContent>
        <B1>Save in flight</B1>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setPending(false)}>Finish saving</Button>
      </DialogActions>
    </Dialog>
  )
}

// The spy only records, so the dialog stays open and the second phase can exercise both dismissal reasons against one mount.
export const CloseIgnoredWhilePendingAndHonoredOnceClear: StoryObj<PendingDialogProps> = {
  args: { onClose: fn() },
  play: async ({ args, step }) => {
    await step('Pending refuses Escape and both outside clicks', async () => {
      await screen.findByRole('dialog')
      await expectDismissalRefused()
      await userEvent.click(
        requireElement(document.querySelector('.MuiBackdrop-root'), 'the dialog backdrop'),
        { pointerEventsCheck: 0 },
      )
      await waitFor(() => expect(screen.getByRole('dialog')).toBeVisible())
      expect(args.onClose).not.toHaveBeenCalled()
    })

    await step('Cleared honors Escape and an outside click', async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Finish saving' }))
      fireEvent.keyDown(screen.getByRole('dialog'), { code: 'Escape', key: 'Escape' })
      await waitFor(() =>
        expect(args.onClose).toHaveBeenLastCalledWith(expect.anything(), 'escapeKeyDown'),
      )
      await clickOutsideDialog()
      await waitFor(() =>
        expect(args.onClose).toHaveBeenLastCalledWith(expect.anything(), 'backdropClick'),
      )
    })
  },
  render: (args) => <PendingDialog {...args} />,
}

// MUI's focus trap polls every 50ms and recovers lost focus onto the container, so a dwell past one poll is what makes "never focused" mean something.
const TRAP_POLL_DWELL_MS = 200

// Counts native focus events on this dialog's own container, from before the action under test.
const watchContainerFocus = async (title: string) => {
  const container = requireElement(
    (await screen.findByRole('dialog', { name: title })).parentElement,
    "the dialog's .MuiDialog-container",
  )
  let count = 0
  container.addEventListener('focus', () => {
    count += 1
  })
  return () => count
}

const pressWithKeyboard = async (button: HTMLElement, canvasElement: HTMLElement) => {
  button.focus()
  await waitFor(() => expect(button).toHaveFocus())
  await userEvent.keyboard('{Enter}', stopWhenDetached(canvasElement))
}

const expectFocusOnNamedDialog = (name: string) =>
  waitFor(() => expect(document.activeElement).toBe(screen.getByRole('dialog', { name })))

const dwellPastTrapPoll = () => new Promise((resolve) => setTimeout(resolve, TRAP_POLL_DWELL_MS))

const expectSwapFocusesDetailsWithoutTouchingOverview = async (canvasElement: HTMLElement) => {
  const containerFocusCount = await watchContainerFocus('Overview')
  await pressWithKeyboard(
    await screen.findByRole('button', { name: 'Show details' }),
    canvasElement,
  )

  await expectFocusOnNamedDialog('Details')
  await dwellPastTrapPoll()
  expect(containerFocusCount()).toBe(0)
  expect(document.activeElement).toBe(screen.getByRole('dialog', { name: 'Details' }))
}

interface SwappingDialogProps {
  /** Whether the content swapped in focuses its own control as it mounts. */
  detailsAutoFocuses: boolean
  /** Whether MUI's focus trap is stood down, so nothing but the dialog's own repair can move focus. */
  trapStoodDown?: boolean
}

const SwappingDialog = ({ detailsAutoFocuses, trapStoodDown }: SwappingDialogProps) => {
  const [showDetails, setShowDetails] = useState(false)
  return (
    <Dialog open disableAutoFocus={trapStoodDown} disableEnforceFocus={trapStoodDown}>
      {showDetails ? (
        <>
          <DialogTitle>Details</DialogTitle>
          <DialogContent>
            <TextField autoFocus={detailsAutoFocuses} label="Note" />
          </DialogContent>
        </>
      ) : (
        <>
          <DialogTitle>Overview</DialogTitle>
          <DialogContent>
            <B1>Summary</B1>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setShowDetails(true)}>Show details</Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  )
}

export const BodySwapFocusesTheNewlyNamedDialog: StoryObj<SwappingDialogProps> = {
  args: { detailsAutoFocuses: false },
  play: async ({ canvasElement }) => {
    await expectSwapFocusesDetailsWithoutTouchingOverview(canvasElement)
  },
  render: (args) => <SwappingDialog {...args} />,
}

export const BodySwapLeavesAnAutoFocusedControlFocused: StoryObj<SwappingDialogProps> = {
  args: { detailsAutoFocuses: true },
  play: async ({ canvasElement }) => {
    const containerFocusCount = await watchContainerFocus('Overview')
    await pressWithKeyboard(
      await screen.findByRole('button', { name: 'Show details' }),
      canvasElement,
    )

    const note = await screen.findByRole('textbox', { name: 'Note' })
    await waitFor(() => expect(note).toHaveFocus())
    await dwellPastTrapPoll()
    expect(note).toHaveFocus()
    expect(containerFocusCount()).toBe(0)
  },
  render: (args) => <SwappingDialog {...args} />,
}

const SubmittingDialog = () => {
  const [pending, setPending] = useState(false)
  return (
    <Dialog open>
      <DialogTitle>Saving changes</DialogTitle>
      <DialogContent>
        <B1>Confirm to save</B1>
      </DialogContent>
      <DialogActions>
        <Button disabled={pending} onClick={() => setPending(true)}>
          Submit
        </Button>
      </DialogActions>
    </Dialog>
  )
}

// The pending state never clears, standing in for a mutation still in flight.
export const SubmitDisablingItselfFocusesTheNamedDialog: StoryObj = {
  play: async ({ canvasElement }) => {
    const containerFocusCount = await watchContainerFocus('Saving changes')
    const submit = await screen.findByRole('button', { name: 'Submit' })
    await pressWithKeyboard(submit, canvasElement)

    await waitFor(() => expect(submit).toBeDisabled())
    await expectFocusOnNamedDialog('Saving changes')
    await dwellPastTrapPoll()
    expect(containerFocusCount()).toBe(0)
    expect(document.activeElement).toBe(screen.getByRole('dialog', { name: 'Saving changes' }))
  },
  render: () => <SubmittingDialog />,
}

// Focus the trap's poll would leave on the container is moved to the Paper by the dialog's own focusin listener, whatever put it there.
export const FocusLandingOnTheContainerMovesToTheNamedDialog: StoryObj = {
  play: async () => {
    const dialog = await screen.findByRole('dialog', { name: 'Saving changes' })
    requireElement(dialog.parentElement, "the dialog's .MuiDialog-container").focus()

    await expectFocusOnNamedDialog('Saving changes')
  },
  render: () => <SubmittingDialog />,
}

// With no focus ever inside the dialog, a body swap is not focus lost from it, so its removal observer leaves the page's focus where it is.
export const BodySwapWithNoFocusInsideTheDialogLeavesFocusAlone: StoryObj<SwappingDialogProps> = {
  args: { detailsAutoFocuses: false, trapStoodDown: true },
  play: async () => {
    // A click event dispatched on its own focuses nothing, unlike a real press.
    fireEvent.click(await screen.findByRole('button', { name: 'Show details' }))

    await screen.findByRole('dialog', { name: 'Details' })
    await dwellPastTrapPoll()
    expect(document.activeElement).toBe(document.body)
  },
  render: (args) => <SwappingDialog {...args} />,
}

// A focusout that never reaches the dialog stands in for a browser that fires none when the focused control is removed (MUI's trap documents Edge, Safari and
// Firefox as such), so only the removal observer can repair this swap before the trap's poll lands on the container.
export const BodySwapWithNoFocusoutStillFocusesTheNamedDialog: StoryObj<SwappingDialogProps> = {
  args: { detailsAutoFocuses: false },
  play: async ({ canvasElement }) => {
    const swallowFocusout = (event: FocusEvent) => event.stopImmediatePropagation()
    window.addEventListener('focusout', swallowFocusout, true)
    try {
      await expectSwapFocusesDetailsWithoutTouchingOverview(canvasElement)
    } finally {
      window.removeEventListener('focusout', swallowFocusout, true)
    }
  },
  render: (args) => <SwappingDialog {...args} />,
}
