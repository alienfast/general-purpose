/**
 * Pins the viewport `pnpm test-storybook` actually renders at, because every way of losing it is silent.
 *
 * `@storybook/addon-vitest` resolves the gate's viewport per story in `setViewport` and falls back to its own
 * hardcoded 1200x900 whenever that resolution comes up empty — no warning, no failure. Three edits reach that
 * fallback without touching anything that looks like a viewport setting: dropping `initialGlobals` from
 * `.storybook/vitest.config.ts`, renaming or removing `lg` from `.storybook/customViewports.ts`, and emptying
 * either half of that entry's `styles` (the addon requires width AND height to be truthy). A `test.browser.viewport`
 * setting can sit inert in the config for a long time without anything failing.
 *
 * 1440x900 is Chromatic's `lg` capture width (`Chromatic.ts`), so the gate and the `lg` snapshots render the same
 * layout. A story whose assertion depends on that width should say so at the assertion site.
 *
 * No spec sibling exists by design: the component is a synthetic probe with no visual content to capture.
 */
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'

import { Chromatic } from './Chromatic.ts'

const GateViewport = () => <div>test-storybook renders at 1440x900</div>

const meta: Meta<typeof GateViewport> = {
  component: GateViewport,
  parameters: Chromatic.behavior,
  title: 'ui/test/GateViewport',
}
export default meta
type Story = StoryObj<typeof GateViewport>

export const RendersAt1440x900: Story = {
  play: async () => {
    expect(window.innerWidth).toBe(1440)
    expect(window.innerHeight).toBe(900)
  },
}
