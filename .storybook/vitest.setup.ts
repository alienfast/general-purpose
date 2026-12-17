// A browser session runs its story files one after another on one browser context, and Storybook registers a story's cleanup for the next story's start, so a cookie
// planted by the last story of a file would reach the next file. Clearing the context also removes HttpOnly and `__Host-` cookies. This hook runs before the project,
// meta and story `beforeEach` hooks, so a story that plants a cookie still gets it.
//
// A story Vitest timed out keeps playing and would act on the next story, so the setup also installs the guard that ends its calls (see orphanedPlayGuard.ts).
import {
  endStoryGeneration,
  ensureOrphanedPlayGuard,
  installOrphanedPlayGuard,
} from '@alienfast/ui/test/orphanedPlayGuard'
import { configure, uninstrumentedUserEvent, userEvent } from 'storybook/test'
import { afterEach, beforeEach } from 'vitest'
import { commands } from 'vitest/browser'

installOrphanedPlayGuard({ configure, uninstrumentedUserEvent, userEvent })

beforeEach(async ({ signal }) => {
  signal.addEventListener('abort', endStoryGeneration, { once: true })
  ensureOrphanedPlayGuard()
  await commands.clearCookies()
})

afterEach(endStoryGeneration)
