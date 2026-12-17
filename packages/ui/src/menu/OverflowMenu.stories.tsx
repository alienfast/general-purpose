/**
 * Visual states of the overflow kebab. The component is captured nowhere else — its two real consumers
 * (ActionButtons' row overflow and a standalone section kebab) only ever snapshot the closed trigger,
 * so the opened paper, its divider placement, and a disabled row are this component's whole Chromatic baseline.
 *
 * Every state needs the menu open, so each play clicks the trigger and stops. The plays assert nothing — the
 * contract claims about orientation, row order, focus and ARIA live in the behavior sibling.
 */
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { fn, screen, userEvent } from 'storybook/test'

import { overflowMenuMeta } from './OverflowMenu.stories.shared.tsx'
import { OverflowMenu } from './OverflowMenu.tsx'

const meta: Meta<typeof OverflowMenu> = {
  ...overflowMenuMeta,
  parameters: Chromatic.options('lg', {}),
  title: 'ui/OverflowMenu',
}

export default meta
type Story = StoryObj<typeof OverflowMenu>

const openMenu = async (name: string) => {
  await userEvent.click(await screen.findByRole('button', { name }))
  await screen.findByRole('menu')
}

/**
 * The opened paper, right-aligned under its trigger: two enabled rows, each with a leading icon. Also the spec
 * file's `dataTour` state — the attributes it stamps are invisible, so the walkthrough-instrumented kebab is this
 * same capture rather than a second identical one; what the attributes ARE is asserted in the behavior sibling.
 */
export const OpenMenu: Story = {
  args: {
    dataTour: 'widget-actions',
    id: 'open-overflow',
    items: [
      { icon: <EditOutlined fontSize="small" />, label: 'Edit', onClick: fn() },
      { icon: <DeleteOutlined fontSize="small" />, label: 'Delete', onClick: fn() },
    ],
    tooltip: 'More actions',
  },
  play: async () => {
    await openMenu('More actions')
  },
}

/** A `divider` on a non-first item draws a separator above it — the destructive-last grouping convention. */
export const MidListDivider: Story = {
  args: {
    id: 'mid-divider-overflow',
    items: [
      { label: 'View', onClick: fn() },
      { divider: true, label: 'Archive', onClick: fn() },
      { label: 'Restore', onClick: fn() },
    ],
    tooltip: 'Mid-list divider',
  },
  play: async () => {
    await openMenu('Mid-list divider')
  },
}

/** The same `divider` on the FIRST item is suppressed — a separator at the paper's top edge would be chrome. */
export const LeadingDividerSuppressed: Story = {
  args: {
    id: 'leading-divider-overflow',
    items: [
      { divider: true, label: 'Archive', onClick: fn() },
      { label: 'Restore', onClick: fn() },
    ],
    tooltip: 'Leading divider suppressed',
  },
  play: async () => {
    await openMenu('Leading divider suppressed')
  },
}

/** A refused action stays visible and greyed rather than vanishing, with its tooltip naming what is missing. */
export const DisabledItemTooltip: Story = {
  args: {
    id: 'disabled-overflow',
    items: [
      { label: 'Enabled action', onClick: fn() },
      { disabled: true, label: 'Restricted action', onClick: fn(), tooltip: 'Requires admin role' },
    ],
    tooltip: 'Actions with a disabled item',
  },
  play: async ({ canvasElement }) => {
    await openMenu('Actions with a disabled item')
    // The menu autofocuses the first row; the tooltip is bound to focus, so one ArrowDown is what puts the
    // disabled row's explanation on screen for the capture.
    await userEvent.keyboard('{ArrowDown}', stopWhenDetached(canvasElement))
    await screen.findByRole('tooltip')
  },
}

/**
 * The unread dot on the trigger and on a row. The first kebab is the closed, undotted trigger — the baseline the dotted
 * one is read against; the second carries the trigger dot and opens onto one dotted and one plain row.
 */
export const UnreadDots: Story = {
  // `args` is unused — `render` below renders two independent menus — but the type requires it.
  args: { id: 'unused', items: [], tooltip: 'unused' },
  play: async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Dotted actions' }))
    await screen.findByRole('menu')
  },
  render: () => (
    <>
      <OverflowMenu
        id="plain-dot-overflow"
        items={[{ label: 'Edit', onClick: fn() }]}
        tooltip="Plain actions"
      />
      <OverflowMenu
        dot="Changed since you last looked"
        id="dotted-overflow"
        items={[
          {
            dot: 'Changed since you last looked',
            label: 'History',
            onClick: fn(),
            type: 'history',
          },
          { label: 'Edit', onClick: fn(), type: 'edit' },
        ]}
        tooltip="Dotted actions"
      />
    </>
  ),
}
