import type { Canvas } from '@alienfast/ui/test/Canvas'
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import { Stack } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useEffect, useState } from 'react'
import { expect, fireEvent, fn, screen, userEvent, waitFor, within } from 'storybook/test'
import { Button } from '../button/Button.tsx'
import { ItemActionButtons } from '../list/ItemActionButtons.tsx'
import { Caption } from '../typo/index.tsx'
import { overflowMenuMeta } from './OverflowMenu.stories.shared.tsx'
import { OverflowMenu } from './OverflowMenu.tsx'
import { useOverflowMenuControl } from './useOverflowMenuControl.ts'

/**
 * Pins the OverflowMenu contract that is otherwise exercised only indirectly through a standalone
 * section kebab and ActionButtons' row overflow: right-edge trigger alignment, leading-divider suppression, a disabled item's
 * reason reaching keyboard, mouse and touch one at a time while the item stays inert, the WAI-ARIA menu-button wiring,
 * and the ActionButtons delegation path.
 *
 * TypeResolvedGlyphs below asserts MUI icon `data-testid`s, which `createSvgIcon` emits only outside a production
 * build — so it has to stay in this snapshot-off file, where Chromatic never runs the play against its own bundle.
 */
const meta: Meta<typeof OverflowMenu> = {
  ...overflowMenuMeta,
  parameters: Chromatic.behavior,
  title: 'ui/OverflowMenu',
}

export default meta
type Story = StoryObj<typeof OverflowMenu>

export const RightOrientation: Story = {
  args: {
    id: 'orientation-overflow',
    items: [
      { icon: <EditOutlined fontSize="small" />, label: 'Edit', onClick: fn() },
      { icon: <DeleteOutlined fontSize="small" />, label: 'Delete', onClick: fn() },
    ],
    tooltip: 'More actions',
  },
  play: async ({ canvas }) => {
    const trigger = await canvas.findByRole('button', { name: 'More actions' })
    await userEvent.click(trigger)

    const menu = await screen.findByRole('menu')
    const paper = menu.closest('.MuiPaper-root') as HTMLElement
    await waitFor(() => {
      const gap = Math.abs(
        paper.getBoundingClientRect().right - trigger.getBoundingClientRect().right,
      )
      expect(gap).toBeLessThan(2)
    })
  },
}

export const DividerPlacement: Story = {
  // `args` is unused — `render` below renders two independent menus — but the type requires it.
  args: { id: 'unused', items: [], tooltip: 'unused' },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'Mid-list divider' }))
    const midListMenu = await screen.findByRole('menu')
    await waitFor(() => expect(within(midListMenu).getAllByRole('separator')).toHaveLength(1))
    const midListRows = Array.from(midListMenu.children).map((row) =>
      row.getAttribute('role') === 'separator' ? 'separator' : row.textContent,
    )
    expect(midListRows).toEqual(['View', 'separator', 'Archive', 'Restore'])

    await userEvent.keyboard('{Escape}', stopWhenDetached(canvasElement))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())

    await userEvent.click(await canvas.findByRole('button', { name: 'Leading divider suppressed' }))
    const leadingMenu = await screen.findByRole('menu')
    expect(within(leadingMenu).queryAllByRole('separator')).toHaveLength(0)
    expect(Array.from(leadingMenu.children).map((row) => row.textContent)).toEqual([
      'Archive',
      'Restore',
    ])
  },
  render: () => (
    <>
      <OverflowMenu
        id="mid-divider-overflow"
        items={[
          { label: 'View', onClick: fn() },
          { divider: true, label: 'Archive', onClick: fn() },
          { label: 'Restore', onClick: fn() },
        ]}
        tooltip="Mid-list divider"
      />
      <OverflowMenu
        id="leading-divider-overflow"
        items={[
          { divider: true, label: 'Archive', onClick: fn() },
          { label: 'Restore', onClick: fn() },
        ]}
        tooltip="Leading divider suppressed"
      />
    </>
  ),
}

const REASON = 'Requires admin role'

export const DisabledWithTooltip: Story = {
  args: {
    id: 'disabled-overflow',
    items: [
      { label: 'Enabled action', onClick: fn() },
      { disabled: true, label: 'Restricted action', onClick: fn(), tooltip: REASON },
    ],
    tooltip: 'Actions with a disabled item',
  },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Actions with a disabled item' }),
    )

    const enabledItem = (await screen.findByText('Enabled action')).closest(
      '[role="menuitem"]',
    ) as HTMLElement
    const restrictedItem = (await screen.findByText('Restricted action')).closest(
      '[role="menuitem"]',
    ) as HTMLElement

    // Menu autofocuses the first item on open.
    await waitFor(() => expect(enabledItem).toHaveFocus())
    // Arrow-key roving focus must still land on the disabled item, not skip past it — this is what
    // `disabledItemsFocusable` buys: a plain script-driven `.focus()` call succeeds on this <li> either way
    // and would not distinguish the two, since disabling it never sets the native `disabled` attribute.
    await userEvent.keyboard('{ArrowDown}', stopWhenDetached(canvasElement))
    await waitFor(() => expect(restrictedItem).toHaveFocus())
    await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent(REASON))
  },
}

const openedRestrictedItem = async (canvas: Canvas, triggerName: string) => {
  await userEvent.click(await canvas.findByRole('button', { name: triggerName }))
  return screen.findByRole('menuitem', { name: /Restricted action/ })
}

const expectPointerLandsOn = (row: HTMLElement) => {
  expect(getComputedStyle(row).pointerEvents).not.toBe('none')
  const { left, top, width, height } = row.getBoundingClientRect()
  expect(row.contains(document.elementFromPoint(left + width / 2, top + height / 2))).toBe(true)
}

// Reads the cascade rather than computed style: `userEvent.hover` never sets CSS `:hover`, and the pseudo-states addon does not rewrite rules
// inserted during a play in the vitest gate. Top-level style rules only, so MUI's `@media (hover: none)` reset is not counted.
const hoverBackgrounds = (row: HTMLElement) => {
  const backgrounds: string[] = []
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRule[]
    try {
      rules = Array.from(sheet.cssRules)
    } catch {
      continue // a cross-origin sheet throws a SecurityError on `cssRules`
    }
    for (const rule of rules) {
      if (!(rule instanceof CSSStyleRule) || !rule.selectorText.includes(':hover')) continue
      const matches = rule.selectorText.split(',').some((selector) => {
        const trimmed = selector.trim()
        if (!trimmed.endsWith(':hover')) return false
        try {
          return row.matches(trimmed.slice(0, -':hover'.length))
        } catch {
          return false // `split(',')` cuts `:is(.a, .b):hover` apart, and a bare `:hover` leaves an empty selector: `matches` throws on both
        }
      })
      if (matches && rule.style.backgroundColor !== '') backgrounds.push(rule.style.backgroundColor)
    }
  }
  return backgrounds
}

const onHoverRestricted = fn()

/** A disabled item that carries a reason must be reachable by a mouse, though ButtonBase's disabled style sets `pointer-events: none`. */
export const DisabledReasonRevealedOnHover: Story = {
  args: {
    id: 'hover-overflow',
    items: [
      { label: 'Enabled action', onClick: fn() },
      { disabled: true, label: 'Restricted action', onClick: onHoverRestricted, tooltip: REASON },
    ],
    tooltip: 'Hover actions',
  },
  play: async ({ canvas, step }) => {
    const restricted = await openedRestrictedItem(canvas, 'Hover actions')

    await step('The row accepts pointer events and a real pointer would land on it', async () => {
      expectPointerLandsOn(restricted)
    })

    await step(
      'Hovering reveals the reason, keeps the default cursor and runs nothing',
      async () => {
        await userEvent.hover(restricted)
        await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent(REASON))
        expect(getComputedStyle(restricted).cursor).toBe('default')
        expect(onHoverRestricted).not.toHaveBeenCalled()
      },
    )

    await step('Its hover fill is suppressed while an enabled row keeps one', async () => {
      const enabled = screen.getByRole('menuitem', { name: 'Enabled action' })
      expect(hoverBackgrounds(restricted).at(-1)).toBe('transparent')
      // `toBeDefined` first: with no matching rule at all, `undefined` would satisfy the `not.toBe` below without proving a fill.
      const enabledFill = hoverBackgrounds(enabled).at(-1)
      expect(enabledFill).toBeDefined()
      expect(enabledFill).not.toBe('transparent')
    })
  },
}

const onInertRestricted = fn()

/**
 * Restoring pointer events must not make the row activatable: the branch wires no `onClick`, so click, Enter and Space
 * run nothing and the menu stays open — the item's own handler never runs and nothing calls `setAnchor(null)`. MUI's
 * `disabled` prop stays on as the second guard.
 */
export const DisabledItemStaysInert: Story = {
  args: {
    id: 'inert-overflow',
    items: [
      { label: 'Enabled action', onClick: fn() },
      { disabled: true, label: 'Restricted action', onClick: onInertRestricted, tooltip: REASON },
    ],
    tooltip: 'Inert actions',
  },
  play: async ({ canvas, canvasElement, step }) => {
    const restricted = await openedRestrictedItem(canvas, 'Inert actions')
    // Dropping `disabled` from this branch alone leaves click, Enter and Space inert here (the branch wires no `onClick`),
    // so the attribute is the only thing that reddens for it.
    expect(restricted).toHaveAttribute('aria-disabled', 'true')
    const menuStaysOpen = async () => {
      await waitFor(() => expect(screen.getByRole('menu')).toBeVisible())
      expect(restricted.isConnected).toBe(true)
    }

    await step('A pointer click runs nothing and leaves the menu open', async () => {
      await userEvent.click(restricted)
      expect(onInertRestricted).not.toHaveBeenCalled()
      await menuStaysOpen()
    })

    await step(
      'Enter and Space on the focused row run nothing and leave the menu open',
      async () => {
        // The click above already moved focus onto the row, so an arrow key would walk past it; focusing it directly
        // is what the keyboard reaches by roving focus.
        restricted.focus()
        await waitFor(() => expect(restricted).toHaveFocus())
        await userEvent.keyboard('{Enter}', stopWhenDetached(canvasElement))
        await userEvent.keyboard(' ', stopWhenDetached(canvasElement))
        expect(onInertRestricted).not.toHaveBeenCalled()
        await menuStaysOpen()
      },
    )
  },
}

const onRowBelowRestricted = fn()

/**
 * The open reason tooltip is non-interactive (`disableInteractive`), so its popper takes no pointer events: a click
 * aimed at an enabled row below a disabled one lands on that row even though the tooltip sits over it.
 */
export const DisabledReasonLeavesNextRowReachable: Story = {
  args: {
    id: 'next-row-overflow',
    items: [
      { disabled: true, label: 'Restricted action', onClick: fn(), tooltip: REASON },
      { label: 'Enabled action', onClick: onRowBelowRestricted },
    ],
    tooltip: 'Next row actions',
  },
  play: async ({ canvas, step }) => {
    const restricted = await openedRestrictedItem(canvas, 'Next row actions')
    const nextRow = await screen.findByRole('menuitem', { name: 'Enabled action' })

    await step('With the reason open, the next row is still what a pointer lands on', async () => {
      await userEvent.hover(restricted)
      const tooltip = await screen.findByRole('tooltip')
      await waitFor(() => expect(tooltip).toHaveTextContent(REASON))
      // Popper sets the placement only once it has measured, and before that the tooltip sits at the origin, so a
      // pointer probe taken earlier would pass without having tested the real position.
      await waitFor(() => expect(tooltip).toHaveAttribute('data-popper-placement'))
      expectPointerLandsOn(nextRow)
    })

    await step('Clicking the next row runs its handler', async () => {
      await userEvent.click(nextRow)
      await waitFor(() => expect(onRowBelowRestricted).toHaveBeenCalledTimes(1))
    })
  },
}

const onTouchRestricted = fn()

/**
 * A tap is all a menu row gets: MUI's default 700ms touch delay is a long press, so the reason must open on `touchstart`,
 * and MUI's default 1500ms leave delay would close a sentence-long reason before it is read.
 */
export const DisabledReasonRevealedOnTouch: Story = {
  args: {
    id: 'touch-overflow',
    items: [
      { label: 'Enabled action', onClick: fn() },
      { disabled: true, label: 'Restricted action', onClick: onTouchRestricted, tooltip: REASON },
    ],
    tooltip: 'Touch actions',
  },
  play: async ({ canvas, step }) => {
    const restricted = await openedRestrictedItem(canvas, 'Touch actions')

    await step('Tapping the row reveals the reason without a long press', async () => {
      // `fireEvent` dispatches straight at the element, so on its own it would pass with pointer events still off.
      expectPointerLandsOn(restricted)
      // A finger lifts before MUI's default 700ms `enterTouchDelay` has elapsed, and `touchend` clears the pending open, so a tooltip still on
      // that default never opens; the pause only separates the two events the way a real tap does.
      fireEvent.touchStart(restricted)
      await new Promise((resolve) => setTimeout(resolve, 50))
      fireEvent.touchEnd(restricted)
      await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent(REASON))
    })

    await step("The reason stays open past MUI's default 1500ms leave delay", async () => {
      // Waiting past the delay is the only way to observe that a timer has not closed the tooltip.
      await new Promise((resolve) => setTimeout(resolve, 1800))
      expect(screen.getByRole('tooltip')).toHaveTextContent(REASON)
    })

    await step('The click a tap synthesizes runs nothing and leaves the menu open', async () => {
      fireEvent.click(restricted)
      expect(onTouchRestricted).not.toHaveBeenCalled()
      await waitFor(() => expect(screen.getByRole('menu')).toBeVisible())
    })
  },
}

const SECOND_REASON = 'Requires owner role'

interface Finger {
  id: number
  x: number
  y: number
}

// The sibling stories' bare `fireEvent.touch*` calls carry no touches, and the component measures how far each finger travelled. `resting` lists the
// fingers already down, which `touches` reports alongside the one that changed.
const dispatchTouch = (
  target: HTMLElement,
  type: 'touchstart' | 'touchmove' | 'touchend',
  finger: Finger,
  resting: Finger[] = [],
) => {
  const toTouch = ({ id, x, y }: Finger) =>
    new Touch({ clientX: x, clientY: y, identifier: id, target })
  const changed = toTouch(finger)
  const held = resting.map(toTouch)
  target.dispatchEvent(
    new TouchEvent(type, {
      bubbles: true,
      cancelable: true,
      changedTouches: [changed],
      touches: type === 'touchend' ? held : [...held, changed],
    }),
  )
}

// Either side of the component's tap slop.
const PAST_SLOP_PX = 16
const WITHIN_SLOP_PX = 5

const fingerOn = (row: HTMLElement, id: number, dy = 0): Finger => {
  const { left, top, width, height } = row.getBoundingClientRect()
  return { id, x: left + width / 2, y: top + height / 2 + dy }
}

// The move shares the touchstart's task, so it lands before any of Tooltip's timers can fire.
const scrollFrom = (row: HTMLElement, id = 1) => {
  dispatchTouch(row, 'touchstart', fingerOn(row, id))
  dispatchTouch(row, 'touchmove', fingerOn(row, id, PAST_SLOP_PX))
}

const touchScrollArgs = {
  id: 'touch-scroll-overflow',
  items: [
    { label: 'Enabled action', onClick: fn() },
    { disabled: true, label: 'Restricted action', onClick: fn(), tooltip: REASON },
    { disabled: true, label: 'Owner action', onClick: fn(), tooltip: SECOND_REASON },
  ],
  tooltip: 'Touch scroll actions',
}

/**
 * A touch that turns into a scroll, wherever in a menu taller than the viewport its finger went down, never opens a disabled row's reason and closes
 * one already open; a tap that stays inside the slop still opens it, and a scroll leaves the mouse route to another row's reason alone.
 */
export const DisabledReasonStaysClosedWhenTouchScrolls: Story = {
  args: touchScrollArgs,
  play: async ({ canvas, step }) => {
    const restricted = await openedRestrictedItem(canvas, 'Touch scroll actions')
    const enabled = screen.getByRole('menuitem', { name: 'Enabled action' })
    const ownerRow = screen.getByRole('menuitem', { name: /Owner action/ })

    await step('A touch that scrolls before the enter delay never opens the reason', async () => {
      // The lift waits until Tooltip's touch timer has fired, since a touchend before it cancels the open outright.
      scrollFrom(restricted)
      await new Promise((resolve) => setTimeout(resolve, 20))
      dispatchTouch(restricted, 'touchend', fingerOn(restricted, 1, PAST_SLOP_PX))
      // Waiting past Tooltip's 100ms enter delay is the only way to observe that nothing opens: a touchend does not cancel that timer.
      await new Promise((resolve) => setTimeout(resolve, 300))
      expect(screen.queryByText(REASON)).toBeNull()
    })

    await step('A finger that moves after the reason opened closes it at once', async () => {
      dispatchTouch(restricted, 'touchstart', fingerOn(restricted, 1))
      await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent(REASON))
      dispatchTouch(restricted, 'touchmove', fingerOn(restricted, 1, PAST_SLOP_PX))
      await waitFor(() => expect(screen.queryByText(REASON)).toBeNull())
      dispatchTouch(restricted, 'touchend', fingerOn(restricted, 1, PAST_SLOP_PX))
    })

    await step(
      'The finger that scrolled is the one measured, not one resting elsewhere',
      async () => {
        const thumb = fingerOn(enabled, 1)
        dispatchTouch(enabled, 'touchstart', thumb)
        const finger = fingerOn(restricted, 2)
        dispatchTouch(restricted, 'touchstart', finger, [thumb])
        dispatchTouch(restricted, 'touchmove', { ...finger, y: finger.y + 60 }, [thumb])
        // Waiting past the enter delay is the only way to observe that nothing opens.
        await new Promise((resolve) => setTimeout(resolve, 300))
        expect(screen.queryByText(REASON)).toBeNull()
        dispatchTouch(restricted, 'touchend', { ...finger, y: finger.y + 60 }, [thumb])
        dispatchTouch(enabled, 'touchend', thumb)
      },
    )

    await step('A still tap opens the reason and keeps it open', async () => {
      dispatchTouch(restricted, 'touchstart', fingerOn(restricted, 1))
      await new Promise((resolve) => setTimeout(resolve, 50))
      dispatchTouch(restricted, 'touchend', fingerOn(restricted, 1))
      await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent(REASON))
      // Waiting past MUI's default 1500ms leave delay is the only way to observe that a timer has not closed it.
      await new Promise((resolve) => setTimeout(resolve, 1800))
      expect(screen.getByRole('tooltip')).toHaveTextContent(REASON)
    })

    await step(
      'A touch that starts on an enabled row and scrolls closes the open reason',
      async () => {
        scrollFrom(enabled)
        await waitFor(() => expect(screen.queryByText(REASON)).toBeNull())
        dispatchTouch(enabled, 'touchend', fingerOn(enabled, 1, PAST_SLOP_PX))
      },
    )

    await step('A finger that jitters inside the slop still opens the reason', async () => {
      dispatchTouch(restricted, 'touchstart', fingerOn(restricted, 1))
      dispatchTouch(restricted, 'touchmove', fingerOn(restricted, 1, WITHIN_SLOP_PX))
      await new Promise((resolve) => setTimeout(resolve, 50))
      dispatchTouch(restricted, 'touchend', fingerOn(restricted, 1, WITHIN_SLOP_PX))
      await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent(REASON))
    })

    await step("After a scroll, hovering another row still opens that row's reason", async () => {
      scrollFrom(restricted)
      dispatchTouch(restricted, 'touchend', fingerOn(restricted, 1, PAST_SLOP_PX))
      await userEvent.hover(ownerRow)
      await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent(SECOND_REASON))
    })
  },
}

// A touch's open is not requested until Tooltip's enter delay has elapsed, which is 0 while MUI's module-level hysteresis flag is set: any tooltip's open
// sets it and only that tooltip's close starts the 800ms that clears it, so earlier stories in the page routinely leave it set.
const restoreEnterDelay = async (row: HTMLElement) => {
  await userEvent.hover(row)
  await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent(SECOND_REASON))
  await userEvent.unhover(row)
  await waitFor(() => expect(screen.queryByText(SECOND_REASON)).toBeNull())
  // Waiting out the 800ms is the only way to observe the flag clear.
  await new Promise((resolve) => setTimeout(resolve, 1000))
}

/**
 * A flick whose finger lifts before Tooltip's enter delay has elapsed still never opens the reason, and neither does a touch elsewhere in the menu during
 * that delay. Its own export, since the default enter delay must be in force and the other play's steps leave the hysteresis flag set.
 */
export const DisabledReasonStaysClosedWhenAFlickLiftsBeforeTheEnterDelay: Story = {
  args: touchScrollArgs,
  play: async ({ canvas, step }) => {
    const restricted = await openedRestrictedItem(canvas, 'Touch scroll actions')
    const enabled = screen.getByRole('menuitem', { name: 'Enabled action' })
    const ownerRow = screen.getByRole('menuitem', { name: /Owner action/ })

    await step('A flick that lifts before the enter delay never opens the reason', async () => {
      await restoreEnterDelay(ownerRow)
      scrollFrom(restricted)
      await new Promise((resolve) => setTimeout(resolve, 20))
      dispatchTouch(restricted, 'touchend', fingerOn(restricted, 1, PAST_SLOP_PX))
      // Waiting past Tooltip's 100ms enter delay is the only way to observe that nothing opens: a touchend does not cancel that timer.
      await new Promise((resolve) => setTimeout(resolve, 300))
      expect(screen.queryByText(REASON)).toBeNull()
    })

    await step(
      'A touch on another row during the enter delay does not lift the refusal',
      async () => {
        await restoreEnterDelay(ownerRow)
        scrollFrom(restricted)
        await new Promise((resolve) => setTimeout(resolve, 20))
        dispatchTouch(enabled, 'touchstart', fingerOn(enabled, 2))
        // Waiting past the enter delay is the only way to observe that nothing opens.
        await new Promise((resolve) => setTimeout(resolve, 300))
        expect(screen.queryByText(REASON)).toBeNull()
        dispatchTouch(restricted, 'touchend', fingerOn(restricted, 1, PAST_SLOP_PX))
        dispatchTouch(enabled, 'touchend', fingerOn(enabled, 2))
      },
    )
  },
}

const oneReasonArgs = {
  id: 'one-reason-overflow',
  items: [
    { disabled: true, label: 'First restricted', onClick: fn(), tooltip: REASON },
    { disabled: true, label: 'Second restricted', onClick: fn(), tooltip: SECOND_REASON },
  ],
  tooltip: 'One reason actions',
}

const expectOnlyReason = (reason: string) =>
  waitFor(() => {
    const tooltips = screen.getAllByRole('tooltip')
    expect(tooltips).toHaveLength(1)
    expect(tooltips[0]).toHaveTextContent(reason)
  })

/**
 * Two adjacent disabled rows must not show their reasons together: a tap leaves its tooltip open for `leaveTouchDelay`, so a
 * second tap inside that window would otherwise stack its reason over the first's.
 */
export const DisabledReasonsShowOneAtATime: Story = {
  args: oneReasonArgs,
  play: async ({ canvas, step }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'One reason actions' }))
    const first = await screen.findByRole('menuitem', { name: /First restricted/ })
    const second = await screen.findByRole('menuitem', { name: /Second restricted/ })

    const tap = async (row: HTMLElement) => {
      fireEvent.touchStart(row)
      await new Promise((resolve) => setTimeout(resolve, 50))
      fireEvent.touchEnd(row)
    }

    await step('Tapping the first row shows its reason', async () => {
      await tap(first)
      await expectOnlyReason(REASON)
    })

    await step('Tapping the second row replaces the first reason with its own', async () => {
      await tap(second)
      await expectOnlyReason(SECOND_REASON)
    })
  },
}

/** Moving keyboard focus between two disabled rows hands the single open reason from one to the other, closing on blur and opening on focus in that order. */
export const DisabledReasonsShowOneAtATimeByKeyboard: Story = {
  args: oneReasonArgs,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'One reason actions' }))
    const first = await screen.findByRole('menuitem', { name: /First restricted/ })
    const second = await screen.findByRole('menuitem', { name: /Second restricted/ })

    // Menu autofocuses the first item on open.
    await waitFor(() => expect(first).toHaveFocus())

    await userEvent.keyboard('{ArrowDown}', stopWhenDetached(canvasElement))
    await waitFor(() => expect(second).toHaveFocus())
    await expectOnlyReason(SECOND_REASON)

    await userEvent.keyboard('{ArrowUp}', stopWhenDetached(canvasElement))
    await waitFor(() => expect(first).toHaveFocus())
    await expectOnlyReason(REASON)
  },
}

/**
 * A reason left open when the menu closes must not be open again when the menu reopens: the tooltips remount, so only state
 * held above them could carry it over.
 */
export const DisabledReasonDoesNotReappearOnReopen: Story = {
  args: {
    id: 'reopen-overflow',
    items: [
      { label: 'Enabled action', onClick: fn() },
      { disabled: true, label: 'Restricted action', onClick: fn(), tooltip: REASON },
    ],
    tooltip: 'Reopen actions',
  },
  play: async ({ canvas }) => {
    const trigger = await canvas.findByRole('button', { name: 'Reopen actions' })
    await userEvent.click(trigger)
    // The menu autofocuses the enabled first row, so tapping the restricted one leaves its tooltip with no blur to close it when the menu goes, and
    // the reopen focuses a row that opens no reason of its own.
    const restricted = await screen.findByRole('menuitem', { name: /Restricted action/ })
    fireEvent.touchStart(restricted)
    await new Promise((resolve) => setTimeout(resolve, 50))
    fireEvent.touchEnd(restricted)
    await expectOnlyReason(REASON)

    // Escape would close the tooltip through its own key handler, and a moving pointer through its mouseleave; a bare click on
    // the backdrop closes only the menu.
    const backdrop = document.querySelector('.MuiBackdrop-root')
    if (!(backdrop instanceof HTMLElement)) throw new Error('the menu renders no backdrop')
    fireEvent.click(backdrop)
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())

    await userEvent.click(trigger)
    await screen.findByRole('menuitem', { name: /Restricted action/ })
    // Waiting past Tooltip's 100ms enter delay is the only way to observe that nothing opens. Read by text, not role: a tooltip mounted already open
    // sits outside the menu's modal and is aria-hidden by it, so a role query would miss exactly the stale one.
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(screen.queryByText(REASON)).toBeNull()
  },
}

const ROW_CHANGE_EVENT = 'overflow-menu-reason-row-change'

/** Holds `items` in state and swaps the restricted row between reasoned-disabled and enabled on a window event the play dispatches. */
const RowChangingMenu = () => {
  const [hasReason, setHasReason] = useState(true)
  useEffect(() => {
    const handle = (event: Event) =>
      setHasReason(event instanceof CustomEvent && event.detail === true)
    window.addEventListener(ROW_CHANGE_EVENT, handle)
    return () => window.removeEventListener(ROW_CHANGE_EVENT, handle)
  }, [])
  return (
    <OverflowMenu
      id="row-change-overflow"
      items={[
        { label: 'Enabled action', onClick: fn() },
        hasReason
          ? { disabled: true, label: 'Restricted action', onClick: fn(), tooltip: REASON }
          : { label: 'Restricted action', onClick: fn() },
      ]}
      tooltip="Row change actions"
    />
  )
}

const setRowHasReason = (hasReason: boolean) =>
  window.dispatchEvent(new CustomEvent(ROW_CHANGE_EVENT, { detail: hasReason }))

/**
 * A reason left open on a row that stops being a reason row while the menu stays open must not be open when that row becomes one
 * again: the tooltip unmounts without a close, so only state held above it could carry the reason over.
 */
export const DisabledReasonStaysClosedWhenItsRowReturnsWhileMenuOpen: Story = {
  // `args` is unused — `render` below holds the items in state — but the type requires it.
  args: { id: 'unused', items: [], tooltip: 'unused' },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'Row change actions' }))
    // The menu autofocuses the enabled first row, so only the tap below opens a reason.
    const restricted = await screen.findByRole('menuitem', { name: /Restricted action/ })
    fireEvent.touchStart(restricted)
    await new Promise((resolve) => setTimeout(resolve, 50))
    fireEvent.touchEnd(restricted)
    await expectOnlyReason(REASON)

    setRowHasReason(false)
    await waitFor(() => expect(screen.queryByText(REASON)).toBeNull())

    setRowHasReason(true)
    await screen.findByRole('menuitem', { name: /Restricted action/ })
    // Waiting past Tooltip's 100ms enter delay is the only way to observe that nothing opens.
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(screen.queryByText(REASON)).toBeNull()
  },
  render: () => <RowChangingMenu />,
}

const SENTENCE_REASON =
  'Opening this project as another user needs an active impersonation session, which only a superuser holding the project owner role can start; ask an administrator to start one first.'

/**
 * A reason is a sentence, not a label, and the kebab sits at the right edge of a phone: the tooltip must open inside the
 * viewport on both routes that reach it, a tap and keyboard focus, or the start of every wrapped line is cut off.
 */
export const DisabledReasonStaysOnScreenAtPhoneWidth: Story = {
  args: {
    id: 'phone-overflow',
    items: [
      { label: 'Enabled action', onClick: fn() },
      { disabled: true, label: 'Restricted action', onClick: fn(), tooltip: SENTENCE_REASON },
    ],
    tooltip: 'Phone actions',
  },
  globals: { viewport: { value: 'xs' } },
  play: async ({ canvas, canvasElement, step }) => {
    // The gate falls back to a desktop width without saying so when the viewport global does not resolve.
    expect(window.innerWidth).toBeLessThan(600)
    const restricted = await openedRestrictedItem(canvas, 'Phone actions')

    const expectReasonOnScreen = async () => {
      const tooltip = await screen.findByRole('tooltip')
      await waitFor(() => expect(tooltip).toHaveTextContent(SENTENCE_REASON))
      // Before Popper measures, the tooltip sits at the origin, which is on screen whatever the placement would be.
      await waitFor(() => expect(tooltip).toHaveAttribute('data-popper-placement'))
      const { left, right } = tooltip.getBoundingClientRect()
      expect(left).toBeGreaterThanOrEqual(0)
      expect(right).toBeLessThanOrEqual(window.innerWidth)
    }

    await step('Keyboard focus opens the reason inside the viewport', async () => {
      await userEvent.keyboard('{ArrowDown}', stopWhenDetached(canvasElement))
      await waitFor(() => expect(restricted).toHaveFocus())
      await expectReasonOnScreen()
    })

    await step('A tap opens the reason inside the viewport', async () => {
      // Moving focus off the row closes the tooltip the focus opened, so the tap below is what opens this one.
      await userEvent.keyboard('{ArrowUp}', stopWhenDetached(canvasElement))
      await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
      fireEvent.touchStart(restricted)
      await new Promise((resolve) => setTimeout(resolve, 50))
      fireEvent.touchEnd(restricted)
      await expectReasonOnScreen()
    })
  },
}

const onReasonlessDisabled = fn()

/** Only a disabled item WITH a reason is reachable by pointer: without one there is nothing to reveal, so it stays as inert as ever. */
export const DisabledItemWithoutReasonStaysInert: Story = {
  args: {
    id: 'reasonless-overflow',
    items: [
      { label: 'Enabled action', onClick: fn() },
      { disabled: true, label: 'Restricted action', onClick: onReasonlessDisabled },
    ],
    tooltip: 'Reasonless actions',
  },
  play: async ({ canvas, canvasElement, step }) => {
    const restricted = await openedRestrictedItem(canvas, 'Reasonless actions')

    await step('It ignores the pointer', async () => {
      expect(getComputedStyle(restricted).pointerEvents).toBe('none')
      await expect(userEvent.hover(restricted)).rejects.toThrow(/pointer-events: none/)
    })

    await step('Focusing it opens no tooltip', async () => {
      await userEvent.keyboard('{ArrowDown}', stopWhenDetached(canvasElement))
      await waitFor(() => expect(restricted).toHaveFocus())
      // Tooltip's default `enterDelay` is 100ms; waiting past it is the only way to observe that nothing opens.
      await new Promise((resolve) => setTimeout(resolve, 300))
      expect(screen.queryByRole('tooltip')).toBeNull()
      expect(onReasonlessDisabled).not.toHaveBeenCalled()
    })
  },
}

export const MenuButtonAria: Story = {
  args: {
    id: 'aria-overflow',
    items: [
      { label: 'Edit', onClick: fn() },
      { label: 'Delete', onClick: fn() },
    ],
    tooltip: 'ARIA actions',
  },
  play: async ({ canvas }) => {
    const trigger = await canvas.findByRole('button', { name: 'ARIA actions' })
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).not.toHaveAttribute('aria-controls')

    await userEvent.click(trigger)
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'))
    expect(trigger).toHaveAttribute('aria-controls', 'aria-overflow-menu')

    const menu = await screen.findByRole('menu')
    expect(menu).toHaveAccessibleName('ARIA actions')
  },
}

const onViewDetails = fn()

export const RowOverflowPath: Story = {
  // `args` is unused — `render` below renders ItemActionButtons instead — but the type requires it.
  args: { id: 'unused', items: [], tooltip: 'unused' },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'Row actions' }))
    await userEvent.click(await screen.findByText('View details'))
    await waitFor(() => expect(onViewDetails).toHaveBeenCalledTimes(1))
  },
  render: () => (
    <ItemActionButtons
      buckets={[]}
      name="widget-row"
      overflow={{
        items: [{ label: 'View details', onClick: onViewDetails }],
        tooltip: 'Row actions',
      }}
    />
  ),
}

const uncontrolledEdit = fn()

/**
 * The default path — no control props — keeps the anchor in the component's own state: the trigger opens the menu, and choosing a row runs its handler and closes.
 */
export const UncontrolledOpenAndClose: Story = {
  args: {
    id: 'uncontrolled-overflow',
    items: [
      { label: 'Edit', onClick: uncontrolledEdit },
      { label: 'Delete', onClick: fn() },
    ],
    tooltip: 'Uncontrolled actions',
  },
  play: async ({ canvas, step }) => {
    await step('Trigger opens the menu', async () => {
      await userEvent.click(await canvas.findByRole('button', { name: 'Uncontrolled actions' }))
      await screen.findByRole('menu')
    })

    await step('Choosing a row runs its handler and closes the menu', async () => {
      await userEvent.click(await screen.findByText('Edit'))
      await waitFor(() => expect(uncontrolledEdit).toHaveBeenCalledTimes(1))
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    })
  },
}

const outsideCloseHandler = fn()

/**
 * Harness for the controlled pair: `useOverflowMenuControl` owns the anchor, the readout renders what the OWNER
 * knows of the menu's state, and the button closes it without touching the menu's own DOM.
 */
const ControlledOverflowMenu = () => {
  const control = useOverflowMenuControl()
  return (
    <Stack direction="row" sx={{ alignItems: 'center' }}>
      <Caption data-testid="open-readout">{control.open ? 'open' : 'closed'}</Caption>
      <Button
        id="close-from-outside"
        onClick={() => {
          outsideCloseHandler()
          control.close()
        }}
      >
        Close from outside
      </Button>
      <OverflowMenu
        {...control}
        id="controlled-overflow"
        items={[
          { label: 'Edit', onClick: fn() },
          { label: 'Delete', onClick: fn() },
        ]}
        tooltip="Controlled actions"
      />
    </Stack>
  )
}

export const ControlledOpenObserved: Story = {
  // `args` is unused — `render` below mounts the control harness — but the type requires it.
  args: { id: 'unused', items: [], tooltip: 'unused' },
  play: async ({ canvas, canvasElement, step }) => {
    const readout = canvas.getByTestId('open-readout')

    await step('Trigger click opens the menu and the owner learns from its own state', async () => {
      expect(readout).toHaveTextContent('closed')
      await userEvent.click(await canvas.findByRole('button', { name: 'Controlled actions' }))
      await screen.findByRole('menu')
      // The owner learns the menu opened from its own state rather than by reading the DOM: the trigger's click
      // reached it through onAnchorChange, the same channel a user-initiated close below travels back along.
      await waitFor(() => expect(readout).toHaveTextContent('open'))
    })

    await step('A user-initiated close (Escape) also reaches the owner', async () => {
      await userEvent.keyboard('{Escape}', stopWhenDetached(canvasElement))
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
      await waitFor(() => expect(readout).toHaveTextContent('closed'))
    })
  },
  render: () => <ControlledOverflowMenu />,
}

export const ControlledForcedClose: Story = {
  // `args` is unused — `render` below mounts the control harness — but the type requires it.
  args: { id: 'unused', items: [], tooltip: 'unused' },
  play: async ({ canvas }) => {
    // Captured before the menu opens: MUI's Modal hides everything outside the portal from assistive tech, so a
    // role query no longer finds this button once the menu is up.
    const closeButton = await canvas.findByRole('button', { name: 'Close from outside' })

    await userEvent.click(await canvas.findByRole('button', { name: 'Controlled actions' }))
    await screen.findByRole('menu')

    // `fireEvent`, not `userEvent`: the open menu's backdrop covers the viewport, so a simulated pointer click would
    // land on the backdrop and close the menu through MUI's own onClose — proving nothing about `close()`.
    // Dispatching straight at the button keeps the backdrop out of it; the spy confirms the handler is what ran.
    fireEvent.click(closeButton)
    await waitFor(() => expect(outsideCloseHandler).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    await waitFor(() => expect(canvas.getByTestId('open-readout')).toHaveTextContent('closed'))
  },
  render: () => <ControlledOverflowMenu />,
}

export const DataTourAttributes: Story = {
  // `args` is unused — `render` below renders two independent menus — but the type requires it.
  args: { id: 'unused', items: [], tooltip: 'unused' },
  play: async ({ canvas, canvasElement, step }) => {
    await step('dataTour stamps the trigger and the menu paper', async () => {
      const trigger = await canvas.findByRole('button', { name: 'Tour actions' })
      expect(trigger).toHaveAttribute('data-tour', 'widget-actions-button')

      await userEvent.click(trigger)
      const menu = await screen.findByRole('menu')
      expect(menu.closest('.MuiPaper-root')).toHaveAttribute('data-tour', 'widget-actions-menu')

      await userEvent.keyboard('{Escape}', stopWhenDetached(canvasElement))
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    })

    await step('Omitting it emits the attribute nowhere', async () => {
      const trigger = await canvas.findByRole('button', { name: 'Untoured actions' })
      expect(trigger).not.toHaveAttribute('data-tour')

      await userEvent.click(trigger)
      const menu = await screen.findByRole('menu')
      expect(menu.closest('.MuiPaper-root')).not.toHaveAttribute('data-tour')
    })
  },
  render: () => (
    <>
      <OverflowMenu
        dataTour="widget-actions"
        id="tour-overflow"
        items={[{ label: 'Edit', onClick: fn() }]}
        tooltip="Tour actions"
      />
      <OverflowMenu
        id="untoured-overflow"
        items={[{ label: 'Edit', onClick: fn() }]}
        tooltip="Untoured actions"
      />
    </>
  ),
}

/**
 * A `type` item resolves its glyph from ACTION_ICONS so a menu row and the row-action button for the same action
 * cannot drift apart. Enabled and disabled rows reach that glyph through separate branches, so both
 * are pinned here, alongside `icon`'s documented precedence and the no-glyph row that keeps its text flush. The Edit row
 * is asserted enabled, so its glyph is known to come through the enabled branch; the Archive row pins ACTION_ICONS.archive.
 */
export const TypeResolvedGlyphs: Story = {
  args: {
    id: 'type-glyph-overflow',
    items: [
      { label: 'Edit', onClick: fn(), type: 'edit' },
      {
        disabled: true,
        label: 'Delete',
        onClick: fn(),
        tooltip: REASON,
        type: 'delete',
      },
      { icon: <DeleteOutlined fontSize="small" />, label: 'Override', onClick: fn(), type: 'edit' },
      { label: 'Archive', onClick: fn(), type: 'archive' },
      { label: 'History', onClick: fn(), type: 'history' },
      { label: 'Plain', onClick: fn() },
    ],
    tooltip: 'Type-resolved actions',
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'Type-resolved actions' }))
    await screen.findByRole('menu')

    const glyphOf = async (label: string) => {
      const row = (await screen.findByText(label)).closest('[role="menuitem"]') as HTMLElement
      return row.querySelector('svg')?.getAttribute('data-testid') ?? null
    }

    // Asserted as the specific rendered glyph rather than merely "an icon is present": a row falling back to a
    // neighbouring action's glyph is the drift this `type` indirection exists to prevent, and would pass a
    // presence-only check. ACTION_ICONS.delete is DeleteOutlineOutlined, distinct from the DeleteOutlined below.
    expect(await glyphOf('Edit')).toBe('EditOutlinedIcon')
    expect(screen.getByRole('menuitem', { name: 'Edit' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(await glyphOf('Delete')).toBe('DeleteOutlineOutlinedIcon')
    expect(await glyphOf('Override')).toBe('DeleteOutlinedIcon')
    expect(await glyphOf('Archive')).toBe('ArchiveOutlinedIcon')
    expect(await glyphOf('History')).toBe('HistoryOutlinedIcon')
    expect(await glyphOf('Plain')).toBeNull()
  },
}

const DOT_LABEL = 'Changed since you last looked'

export const TriggerDotExposesItsLabel: Story = {
  // `args` is unused — `render` below renders two independent menus — but the type requires it.
  args: { id: 'unused', items: [], tooltip: 'unused' },
  play: async ({ canvas }) => {
    const dotted = await canvas.findByRole('button', { name: 'Dotted trigger' })
    expect(dotted).toHaveAccessibleDescription(DOT_LABEL)
    expect(dotted.closest('.MuiBadge-root')?.querySelector('.MuiBadge-badge')).not.toHaveClass(
      'MuiBadge-invisible',
    )

    const plain = await canvas.findByRole('button', { name: 'Plain trigger' })
    expect(plain).not.toHaveAccessibleDescription()
    expect(plain).not.toHaveAttribute('aria-describedby')
    expect(plain.closest('.MuiBadge-root')?.querySelector('.MuiBadge-badge')).toHaveClass(
      'MuiBadge-invisible',
    )
    expect(canvas.getAllByText(DOT_LABEL)).toHaveLength(1)
    // Referenced by aria-describedby, so it needs no place in the reading order: left in, browse mode announces it a second time beside the button.
    expect(canvas.getByText(DOT_LABEL)).not.toBeVisible()
  },
  render: () => (
    <>
      <OverflowMenu
        dot={DOT_LABEL}
        id="dotted-trigger-overflow"
        items={[{ label: 'Edit', onClick: fn() }]}
        tooltip="Dotted trigger"
      />
      <OverflowMenu
        id="plain-trigger-overflow"
        items={[{ label: 'Edit', onClick: fn() }]}
        tooltip="Plain trigger"
      />
    </>
  ),
}

const onDottedItem = fn()

export const ItemDotExposesItsLabelAndStillFires: Story = {
  args: {
    id: 'item-dot-overflow',
    items: [
      { dot: DOT_LABEL, label: 'History', onClick: onDottedItem, type: 'history' },
      { label: 'Edit', onClick: fn(), type: 'edit' },
    ],
    tooltip: 'Item dot actions',
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'Item dot actions' }))
    await screen.findByRole('menu')

    const dotted = screen.getByRole('menuitem', { name: `History ${DOT_LABEL}` })
    expect(within(dotted).getByText(DOT_LABEL)).toBeInTheDocument()
    expect(dotted.querySelector('.MuiBadge-badge')).not.toHaveClass('MuiBadge-invisible')
    expect(
      screen.getByRole('menuitem', { name: 'Edit' }).querySelector('.MuiBadge-root'),
    ).toBeNull()

    await userEvent.click(dotted)
    await waitFor(() => expect(onDottedItem).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  },
}

const DotClearingMenu = () => {
  const [dot, setDot] = useState<string | undefined>(DOT_LABEL)
  return (
    <OverflowMenu
      dot={dot}
      id="focus-retention-overflow"
      items={[{ label: 'Mark read', onClick: () => setDot(undefined) }]}
      tooltip="Focus retention actions"
    />
  )
}

/** Choosing the item that clears the dot must not remount the trigger: focus returns to the very element it left, so a keyboard user keeps their place. */
export const TriggerKeepsFocusWhenItsDotClears: Story = {
  // `args` is unused — `render` below holds the state that clears the dot — but the type requires it.
  args: { id: 'unused', items: [], tooltip: 'unused' },
  play: async ({ canvas, canvasElement }) => {
    const trigger = await canvas.findByRole('button', { name: 'Focus retention actions' })
    expect(trigger).toHaveAccessibleDescription(DOT_LABEL)

    trigger.focus()
    await userEvent.keyboard('{Enter}', stopWhenDetached(canvasElement))
    await screen.findByRole('menu')
    await userEvent.keyboard('{Enter}', stopWhenDetached(canvasElement))

    await waitFor(() => expect(trigger).not.toHaveAccessibleDescription())
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(trigger.isConnected).toBe(true)
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  },
  render: () => <DotClearingMenu />,
}

type PlayContext = Parameters<NonNullable<Story['play']>>[0]

const HELD_FIRST = 'First action'

const enterKeydown = (target: HTMLElement, repeat = false) =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter', repeat }),
  )

const heldEnterHandles = async ({ canvas, canvasElement }: PlayContext, triggerName: string) => {
  // Captured before the menu opens: the open menu hides everything outside its portal from role queries.
  const trigger = await canvas.findByRole('button', { name: triggerName })
  const firstItem = () => screen.findByRole('menuitem', { name: HELD_FIRST })
  const openByClick = async () => {
    await userEvent.click(trigger)
    const item = await firstItem()
    await waitFor(() => expect(item).toHaveFocus())
    return item
  }
  const expectMenuClosed = async () => {
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    await waitFor(() => expect(trigger).toHaveFocus())
  }
  // Holds Enter on the focused trigger without releasing it: the keydown opens the menu and focus moves to the first item mid-hold.
  const holdEnterIntoMenu = async () => {
    trigger.focus()
    await waitFor(() => expect(trigger).toHaveFocus())
    await userEvent.keyboard('{Enter>}', stopWhenDetached(canvasElement))
    const item = await firstItem()
    await waitFor(() => expect(item).toHaveFocus())
    return item
  }
  return { expectMenuClosed, firstItem, holdEnterIntoMenu, openByClick, trigger }
}

type HeldEnterHandles = Awaited<ReturnType<typeof heldEnterHandles>>

/**
 * The two steps every mount of the trigger owes: a held Enter opens the menu and activates no item, and a fresh Enter on the focused item then activates it
 * once.
 */
const playHeldEnterWiring = async (
  { canvasElement, step }: PlayContext,
  { expectMenuClosed, firstItem, trigger }: HeldEnterHandles,
  firstItemSpy: ReturnType<typeof fn>,
) => {
  await step('a held Enter opens the menu and activates no item', async () => {
    trigger.focus()
    await waitFor(() => expect(trigger).toHaveFocus())
    await userEvent.keyboard('{Enter>4/}', stopWhenDetached(canvasElement))
    expect(firstItemSpy).not.toHaveBeenCalled()
    const item = await firstItem()
    await waitFor(() => expect(item).toHaveFocus())
    await waitFor(() => expect(screen.getByRole('menu')).toBeVisible())
  })

  await step('a fresh Enter on the focused first item activates it once and closes', async () => {
    await userEvent.keyboard('{Enter}', stopWhenDetached(canvasElement))
    await waitFor(() => expect(firstItemSpy).toHaveBeenCalledTimes(1))
    await expectMenuClosed()
    expect(firstItemSpy).toHaveBeenCalledTimes(1)
  })
}

/**
 * The held-Enter guard's own matrix, pinned once here: holding Enter on the ⋮ trigger opens the menu once and activates no item, and a deliberate Enter on a
 * focused item still activates it once. Storybook's keyboard never sets `repeat`, so the held-key latch is what the first step pins and `event.repeat` is
 * pinned apart from it.
 */
const playHeldEnterGuard = async (
  context: PlayContext,
  triggerName: string,
  firstItemSpy: ReturnType<typeof fn>,
) => {
  const { step, canvasElement } = context
  const handles = await heldEnterHandles(context, triggerName)
  const { expectMenuClosed, holdEnterIntoMenu, openByClick, trigger } = handles
  const enterOnFocusedItemActivatesOnce = async () => {
    await userEvent.keyboard('{Enter}', stopWhenDetached(canvasElement))
    await waitFor(() => expect(firstItemSpy).toHaveBeenCalledTimes(1))
    await expectMenuClosed()
    expect(firstItemSpy).toHaveBeenCalledTimes(1)
  }

  await playHeldEnterWiring(context, handles, firstItemSpy)

  await step(
    'a repeat-flagged Enter keydown is dropped on the item and prevented on the trigger',
    async () => {
      firstItemSpy.mockClear()
      const item = await openByClick()
      // MUI prevents the default of an item's own activation too, so `dispatchEvent` alone cannot tell a dropped keydown from a handled one.
      enterKeydown(item, true)
      expect(firstItemSpy).not.toHaveBeenCalled()
      await waitFor(() => expect(screen.getByRole('menu')).toBeVisible())
      expect(enterKeydown(trigger, true)).toBe(false)
      await userEvent.keyboard('{Escape}', stopWhenDetached(canvasElement))
      await expectMenuClosed()
    },
  )

  await step('a menu opened with the mouse takes a fresh Enter on the focused item', async () => {
    firstItemSpy.mockClear()
    await openByClick()
    await enterOnFocusedItemActivatesOnce()
  })

  await step('Space on the focused first item still activates it once', async () => {
    firstItemSpy.mockClear()
    await openByClick()
    await userEvent.keyboard(' ', stopWhenDetached(canvasElement))
    await waitFor(() => expect(firstItemSpy).toHaveBeenCalledTimes(1))
    await expectMenuClosed()
  })

  await step('focus leaving the trigger mid-hold does not release the latch', async () => {
    // Raw keydowns never click a native button, so they set the latch without opening the menu or releasing it.
    trigger.focus()
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(enterKeydown(trigger)).toBe(true)
    trigger.blur()
    await waitFor(() => expect(trigger).not.toHaveFocus())
    expect(enterKeydown(trigger)).toBe(false)
    fireEvent.keyUp(canvasElement, { key: 'Enter' })
    expect(enterKeydown(trigger)).toBe(true)
    fireEvent.keyUp(canvasElement, { key: 'Enter' })
  })

  await step(
    'a hold whose keyup lands outside the trigger and the menu does not cost the next Enter',
    async () => {
      firstItemSpy.mockClear()
      await holdEnterIntoMenu()
      expect(firstItemSpy).not.toHaveBeenCalled()
      fireEvent.keyUp(canvasElement, { key: 'Enter' })
      await enterOnFocusedItemActivatesOnce()
    },
  )

  await step(
    'a hold whose window loses focus before the keyup does not cost the next Enter',
    async () => {
      firstItemSpy.mockClear()
      await holdEnterIntoMenu()
      expect(firstItemSpy).not.toHaveBeenCalled()
      window.dispatchEvent(new Event('blur'))
      await enterOnFocusedItemActivatesOnce()
    },
  )
}

const onHeldEnterFirst = fn()

export const HeldEnterOnTriggerActivatesNoItem: Story = {
  args: {
    id: 'held-enter-overflow',
    items: [
      { label: HELD_FIRST, onClick: onHeldEnterFirst },
      { label: 'Second action', onClick: fn() },
    ],
    tooltip: 'Held Enter actions',
  },
  play: (context) => playHeldEnterGuard(context, 'Held Enter actions', onHeldEnterFirst),
}

const onHeldEnterRowFirst = fn()

/**
 * The guard reached through a row's action cluster, whose overflow is the other mount of this trigger; the matrix itself is pinned once, in
 * `HeldEnterOnTriggerActivatesNoItem`.
 */
export const HeldEnterOnRowTriggerActivatesNoItem: Story = {
  // `args` is unused — `render` below renders ItemActionButtons instead — but the type requires it.
  args: { id: 'unused', items: [], tooltip: 'unused' },
  play: async (context) =>
    playHeldEnterWiring(
      context,
      await heldEnterHandles(context, 'Held Enter row actions'),
      onHeldEnterRowFirst,
    ),
  render: () => (
    <ItemActionButtons
      buckets={[]}
      name="held-enter-row"
      overflow={{
        items: [
          { label: HELD_FIRST, onClick: onHeldEnterRowFirst },
          { label: 'Second action', onClick: fn() },
        ],
        tooltip: 'Held Enter row actions',
      }}
    />
  ),
}
