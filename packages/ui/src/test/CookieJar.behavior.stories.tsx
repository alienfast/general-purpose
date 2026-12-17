/**
 * Pins that every story in `pnpm test-storybook` starts with an empty cookie jar, because a lost reset is silent: a leaked cookie only fails whichever
 * unrelated story the session happens to run after the file that planted it.
 *
 * `PlantsCookiesWithoutCleanup` leaves cookies behind on purpose, one of each kind a name-by-name expiry through `document.cookie` misses (`__Host-` needs
 * `Secure`, and a cookie written without `path` is scoped to the iframe's directory), and registers no cleanup. `StartsWithAnEmptyJar` runs next in the same
 * iframe, so only `.storybook/vitest.setup.ts` can have emptied the jar by then. Both exports are tagged `!dev` so the interactive Storybook never lists the
 * pair, where clicking one then the other would show a red play.
 *
 * No spec sibling exists by design: the component is a synthetic probe with no visual content to capture.
 */
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'

import { Chromatic } from './Chromatic.ts'

const CookieJar = () => <div>test-storybook clears the cookie jar before every story</div>

const meta: Meta<typeof CookieJar> = {
  component: CookieJar,
  parameters: Chromatic.behavior,
  tags: ['!dev', '!autodocs'],
  title: 'ui/test/CookieJar',
}
export default meta
type Story = StoryObj<typeof CookieJar>

// The order is the test: vitest runs a file's stories in declaration order.
export const PlantsCookiesWithoutCleanup: Story = {
  play: async () => {
    /* biome-ignore-start lint/suspicious/noDocumentCookie: plants each kind the way a story would, through document.cookie. */
    document.cookie = 'session-probe=1; path=/'
    document.cookie = 'plain-probe=1; path=/'
    document.cookie = '__Host-probe=1; path=/; Secure'
    document.cookie = 'no-path-probe=1'
    /* biome-ignore-end lint/suspicious/noDocumentCookie: see above */
    expect(document.cookie).toContain('__Host-probe=1')
    expect(document.cookie).toContain('no-path-probe=1')
  },
}

export const StartsWithAnEmptyJar: Story = {
  play: async () => {
    expect(document.cookie).toBe('')
  },
}
