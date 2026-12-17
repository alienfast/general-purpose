import { type Clock, install } from '@sinonjs/fake-timers'

let activeClock: Clock | null = null

/**
 * Freeze Date.now() and new Date() to a fixed point in time.
 * Use in Storybook `beforeEach` for deterministic visual snapshots.
 *
 * Only fakes `Date` — real timers (setTimeout, setInterval, rAF) are untouched.
 * This avoids interference with Apollo MockLink and testing-library waitFor.
 *
 * Idempotent: uninstalls any previously active clock before installing a new one.
 *
 * @returns cleanup function to restore real timers
 */
export function freezeDate(date: Date): () => void {
  if (activeClock) {
    activeClock.uninstall()
    activeClock = null
  }
  const clock: Clock = install({
    now: date,
    toFake: ['Date'],
  })
  activeClock = clock
  return () => {
    clock.uninstall()
    activeClock = null
  }
}
