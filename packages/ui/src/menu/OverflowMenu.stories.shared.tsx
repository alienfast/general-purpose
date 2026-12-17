/**
 * Scaffolding shared by OverflowMenu's spec and behavior story files — the header-row decorator both depend on and
 * the title-less meta base each spreads under its own literal `title`. The name deliberately misses `main.ts`'s
 * story globs, so nothing here indexes as a story — see .claude/rules/storybook.md § Story taxonomy.
 */
import { Stack } from '@mui/material'
import type { Decorator, Meta } from '@storybook/nextjs-vite'

import { OverflowMenu } from './OverflowMenu.tsx'

// Mirrors the real usage this component's docblock prescribes — last element of a section's header row — and,
// unlike a bare render, keeps the trigger clear of the viewport's left edge: too close to it, MUI's Popover clamps
// the menu's own left edge to the viewport margin, which is exactly what the right-alignment stories pin.
//
// Hoisted to a named const rather than written inline: an inline arrow in a shared meta base makes the meta's type
// unnameable, and the error lands on every file that spreads it (storybook.md § Shared scaffolding).
const withHeaderRow: Decorator = (Story) => (
  <Stack direction="row" sx={{ justifyContent: 'flex-end', width: 480 }}>
    <Story />
  </Stack>
)

export const overflowMenuMeta: Meta<typeof OverflowMenu> = {
  component: OverflowMenu,
  decorators: [withHeaderRow],
}
