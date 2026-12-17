import type { configure, uninstrumentedUserEvent, userEvent } from 'storybook/test'

/**
 * Stops a play that vitest timed out (it keeps running) from acting on the stories after it: a user-event call in flight is rejected once its story has ended,
 * and a Testing Library await that settles after it is parked. See `.claude/rules/storybook.md` § "A timed-out play parks at its next `storybook/test` await".
 */

let generation = 0

class EndedStoryError extends Error {
  constructor() {
    super(
      'The story that started this user-event call has ended; the call stopped before its next action.',
    )
  }
}

export const endStoryGeneration = (): void => {
  generation += 1
}

type AdvanceTimers = (delay: number) => Promise<void> | void
type UserEventMethod = (...args: unknown[]) => unknown
type UserEventMethods = Record<string, UserEventMethod | undefined>
type GuardTarget = {
  configure: typeof configure
  // The instrumented object plays import and the raw one Storybook's `enhanceContext` loader builds `context.userEvent` from. They are distinct objects
  // wherever the instrumenter is active (the lane's iframe), and one object where it is not.
  userEvent: typeof userEvent
  uninstrumentedUserEvent: typeof uninstrumentedUserEvent
}
type AsyncWrapper = <T>(callback: () => Promise<T>) => Promise<T>

// The index of the options argument in each direct user-event method (the bundled `directApi`). `tab` is rerouted below and `clear` takes no options.
const OPTIONS_INDEX: Readonly<Record<string, number>> = {
  click: 1,
  copy: 0,
  cut: 0,
  dblClick: 1,
  deselectOptions: 2,
  hover: 1,
  keyboard: 1,
  paste: 1,
  pointer: 1,
  selectOptions: 2,
  tripleClick: 1,
  type: 2,
  unhover: 1,
  upload: 2,
}

// The key strings user-event's own `tab` sends, since `tab` is rerouted through `keyboard` below. The unit test compares the key events of the rerouted `tab`
// with user-event's own for no options, `{ shift: true }` and `{ shift: false }`. A direct call starts with a fresh keyboard, so the release prefix of the
// `shift: false` string is a no-op there: that case pins its key events, not its exact text.
const tabKeys = (shift: unknown): string =>
  shift === true
    ? '{Shift>}{Tab}{/Shift}'
    : shift === false
      ? '[/ShiftLeft][/ShiftRight]{Tab}'
      : '{Tab}'

const parked = <T>(): Promise<T> => new Promise<T>(() => {})

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isAdvanceTimers = (value: unknown): value is AdvanceTimers => typeof value === 'function'

const isMethod = (value: unknown): value is UserEventMethod => typeof value === 'function'

const callerAdvanceTimers = (options: unknown): AdvanceTimers | undefined =>
  isRecord(options) && isAdvanceTimers(options.advanceTimers) ? options.advanceTimers : undefined

/**
 * user-event starts `advanceTimers(delay)` beside its own `delay` timer before every key and pointer action and acts once both settle. This registers its own
 * `delay` timer first, then runs the caller's `advanceTimers` (a fake-timer tick, `stopWhenDetached`) beside it, so a tick that advances a fake clock fires
 * both. It inspects the generation after that wait.
 *
 * A call is stopped only where it waits: `clear` is not patched and acts synchronously, `copy`, `cut` and `paste` act before any wait, and `delay: null` skips
 * every wait. An orphaned play stops there because it never reaches those calls.
 */
const guardAdvanceTimers =
  (entry: number, own: AdvanceTimers | undefined) =>
  async (delay: number): Promise<void> => {
    const slept = new Promise<void>((resolve) => {
      globalThis.setTimeout(resolve, delay)
    })
    await Promise.all([slept, own?.(delay)])
    if (entry !== generation) {
      throw new EndedStoryError()
    }
  }

const guardOptions = (
  entry: number,
  options: unknown,
  inherited?: AdvanceTimers,
): Record<string, unknown> => ({
  ...(isRecord(options) ? options : {}),
  advanceTimers: guardAdvanceTimers(entry, callerAdvanceTimers(options) ?? inherited),
})

/**
 * An instance's methods take no per-call options, so its guard is in its config, bound to the generation the instance was set up in. `user.setup(options)`
 * merges `options` over that config, so a sub-instance's `setup` is guarded the same way, recursively, and keeps the generation and the caller's
 * `advanceTimers` of the instance it came from.
 */
const guardedSetup =
  (entry: number, inherited: AdvanceTimers | undefined, setup: UserEventMethod): UserEventMethod =>
  (...args) => {
    const api = setup(guardOptions(entry, args[0], inherited))
    const nested = isRecord(api) ? api.setup : undefined
    if (!isRecord(api) || !isMethod(nested)) {
      throw new Error(
        'userEvent.setup() returned no setup(); the orphaned-play guard no longer matches storybook/test.',
      )
    }
    return {
      ...api,
      setup: guardedSetup(entry, callerAdvanceTimers(args[0]) ?? inherited, nested),
    }
  }

// Every wrapper the guard composed, keyed to the wrapper it runs over. Membership is how a re-composition recognizes its own wrapper as live, and the chain
// is how a restore finds the wrapper that was there before the guard.
const composed = new WeakMap<AsyncWrapper, AsyncWrapper>()

const STALE_INSTANCE_WARNING =
  'orphaned-play guard: this user-event call went through a userEvent.setup() instance created in a story that already ended, so it was parked and the story ' +
  'will hang until it times out. Create the instance inside the play.'

const parkLate =
  (previous: AsyncWrapper): AsyncWrapper =>
  <T>(callback: () => Promise<T>): Promise<T> => {
    const entry = generation
    // Settling after the generation ended, by resolve or reject, parks the call: the orphaned play must not reach its next statement. A call made in the live
    // generation that rejects with the guard's own error went through an instance set up in an ended one; it parks too, so an orphan cannot escape through a
    // `try/catch`, and it says why, since nothing else shows the cause.
    return previous(callback).then(
      (value) => (entry === generation ? value : parked<T>()),
      (error: unknown) => {
        if (entry === generation) {
          if (!(error instanceof EndedStoryError)) throw error
          console.warn(STALE_INSTANCE_WARNING)
        }
        return parked<T>()
      },
    )
  }

const guardAsyncWrapper = (previous: AsyncWrapper): AsyncWrapper => {
  const guarded = parkLate(previous)
  composed.set(guarded, previous)
  return guarded
}

const unwrapGuards = (wrapper: AsyncWrapper): AsyncWrapper => {
  let base = wrapper
  for (let inner = composed.get(base); inner; inner = composed.get(base)) base = inner
  return base
}

type Active = { configure: typeof configure; restore: () => void }
let active: Active | undefined

/**
 * Composes the guard over Testing Library's live `asyncWrapper` unless the live one is already the guard's, so calling it again is a no-op. The setup file
 * calls it in a `beforeEach` because the Storybook project `beforeAll` (`@storybook/react`, `@storybook/nextjs-vite`) calls
 * `configure({ asyncWrapper, … })` in object form after the setup file is imported, which replaces whatever wrapper is live; the wrapper it replaced keeps
 * running underneath (React's act environment).
 *
 * Reads the live wrapper through `configure`'s function form, never `getConfig()`: in the lane the instrumenter is active, and the instrumented `getConfig()`
 * re-instruments its result in place, replacing the live config's functions with tracking wrappers.
 */
export const ensureOrphanedPlayGuard = (): void => {
  if (!active)
    throw new Error('ensureOrphanedPlayGuard was called before installOrphanedPlayGuard.')
  active.configure((existing) =>
    composed.has(existing.asyncWrapper)
      ? {}
      : { asyncWrapper: guardAsyncWrapper(existing.asyncWrapper) },
  )
}

/** Patches one user-event object in place and returns the function that puts its methods back. */
const guardUserEvent = (label: string, methods: UserEventMethods): (() => void) => {
  const originals = new Map<string, UserEventMethod>()
  const restore = (): void => {
    for (const [name, original] of originals) methods[name] = original
  }
  const patch = (
    name: string,
    replacement: (original: UserEventMethod) => UserEventMethod,
  ): void => {
    const original = methods[name]
    if (!original)
      throw new Error(
        `${label}.${name} is missing; the orphaned-play guard no longer matches storybook/test.`,
      )
    originals.set(name, original)
    methods[name] = replacement(original)
  }

  try {
    for (const [name, index] of Object.entries(OPTIONS_INDEX)) {
      patch(name, (original) => (...args) => {
        const next = [...args]
        next[index] = guardOptions(generation, next[index])
        return original(...next)
      })
    }
    // The direct `tab(options)` forwards no options to user-event's config, so no `advanceTimers` can reach it; `keyboard` does take them and sends the same
    // keys.
    patch('tab', () => (...args) => {
      const [options] = args
      const shift = isRecord(options) ? options.shift : undefined
      const keyboard = methods.keyboard
      if (!keyboard) throw new Error(`${label}.keyboard is missing`)
      return Promise.resolve(keyboard(tabKeys(shift))).then(() => undefined)
    })
    patch(
      'setup',
      (original) =>
        (...args) =>
          guardedSetup(generation, undefined, original)(...args),
    )
  } catch (error) {
    restore()
    throw error
  }
  return restore
}

/**
 * Installs the guard on both `userEvent` objects `storybook/test` exports (in place, so every importer sees it) and on Testing Library's `asyncWrapper`, and
 * returns a function that restores all of it. A second install while one is active is a no-op that returns the first one's restore function.
 */
export const installOrphanedPlayGuard = ({
  configure: configureTestingLibrary,
  userEvent: instrumented,
  uninstrumentedUserEvent: raw,
}: GuardTarget): (() => void) => {
  if (active) return active.restore

  // The exports' types name each method; patching by name needs a name-indexed view. The casts are confined to this function.
  const targets: [string, UserEventMethods][] = [
    ['userEvent', instrumented as unknown as UserEventMethods],
  ]
  if (raw !== instrumented)
    targets.push(['uninstrumentedUserEvent', raw as unknown as UserEventMethods])

  const undos: (() => void)[] = []
  try {
    for (const [label, methods] of targets) undos.push(guardUserEvent(label, methods))
  } catch (error) {
    for (const undo of undos) undo()
    throw error
  }

  const restore = (): void => {
    for (const undo of undos) undo()
    // Whatever wrapper sits under the guard goes back; a live wrapper that is not the guard's (replaced and not yet re-composed) is left as it is.
    configureTestingLibrary((existing) => {
      const base = unwrapGuards(existing.asyncWrapper)
      return base === existing.asyncWrapper ? {} : { asyncWrapper: base }
    })
    active = undefined
  }
  active = { configure: configureTestingLibrary, restore }
  ensureOrphanedPlayGuard()
  return restore
}
