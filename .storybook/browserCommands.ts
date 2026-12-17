import type { BrowserCommand } from 'vitest/node'

declare module 'vitest/browser' {
  interface BrowserCommands {
    clearCookies: () => Promise<void>
  }
}

/** Empties the jar of the one browser context the calling session drives. */
export const clearCookies: BrowserCommand<[]> = async ({ context }) => {
  await context.clearCookies()
}
