import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CombinedGraphQLErrors } from '@apollo/client'
import { GraphQLError } from 'graphql'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isApolloNavigationError } from '../apolloNavigationErrors.ts'
import { APOLLO_OPERATION_TIMEOUT_MS } from '../apolloOperationTimeout.ts'
import { isStoreResetting, subscribeStoreReset, trackStoreReset } from '../storeResetWindow.ts'

type Deferred<T = void> = {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (e: Error) => void
}
const deferred = <T = void>(): Deferred<T> => {
  let resolve!: (value: T) => void
  let reject!: (e: Error) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, reject, resolve }
}

const NEVER_NAVIGATION = 'Some wording Apollo has never used'

describe('trackStoreReset / isStoreResetting', () => {
  it('is closed until a reset starts and closes again once the reset settles', async () => {
    expect(isStoreResetting()).toBe(false)
    const d = deferred()
    const tracked = trackStoreReset(() => d.promise)
    expect(isStoreResetting()).toBe(true)
    d.resolve()
    await tracked
    expect(isStoreResetting()).toBe(false)
  })

  it('closes on rejection too, and still surfaces the rejection', async () => {
    const d = deferred()
    const tracked = trackStoreReset(() => d.promise)
    d.reject(new Error('refetch failed'))
    await expect(tracked).rejects.toThrow('refetch failed')
    expect(isStoreResetting()).toBe(false)
  })

  it('closes when the reset itself throws synchronously', () => {
    expect(() =>
      trackStoreReset(() => {
        throw new Error('no client')
      }),
    ).toThrow('no client')
    expect(isStoreResetting()).toBe(false)
  })

  it('stays open across overlapping resets until the last one settles', async () => {
    const a = deferred()
    const b = deferred()
    const ta = trackStoreReset(() => a.promise)
    const tb = trackStoreReset(() => b.promise)
    a.resolve()
    await ta
    expect(isStoreResetting(), 'a settled but b is still in flight').toBe(true)
    b.resolve()
    await tb
    expect(isStoreResetting()).toBe(false)
  })
})

describe('subscribeStoreReset', () => {
  const unsubscribes: (() => void)[] = []
  const listen = () => {
    const listener = vi.fn()
    unsubscribes.push(subscribeStoreReset(listener))
    return listener
  }

  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    for (const unsubscribe of unsubscribes.splice(0)) unsubscribe()
    // An arm that fails before settling its reset leaves a share open on the module-level counter; the bound closes it so later arms start from zero.
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('notifies once when the window opens and once when it closes', async () => {
    const listener = listen()
    const d = deferred()
    const tracked = trackStoreReset(() => d.promise)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(isStoreResetting(), 'open by the time it is told').toBe(true)
    d.resolve()
    await tracked
    expect(listener).toHaveBeenCalledTimes(2)
    expect(isStoreResetting(), 'closed by the time it is told').toBe(false)
  })

  it('notifies when the bound closes the window while the reset is still pending', async () => {
    const listener = listen()
    const d = deferred()
    const tracked = trackStoreReset(() => d.promise)
    vi.advanceTimersByTime(APOLLO_OPERATION_TIMEOUT_MS - 1)
    expect(listener).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(listener).toHaveBeenCalledTimes(2)
    d.resolve()
    await tracked
  })

  it('notifies only on the outer open and the final close of overlapping resets', async () => {
    const listener = listen()
    const a = deferred()
    const b = deferred()
    const ta = trackStoreReset(() => a.promise)
    const tb = trackStoreReset(() => b.promise)
    expect(listener, 'the second share opens nothing new').toHaveBeenCalledTimes(1)
    a.resolve()
    await ta
    expect(listener, 'the first share closing leaves the window open').toHaveBeenCalledTimes(1)
    b.resolve()
    await tb
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('does not notify again when a reset settles after the bound already closed its share', async () => {
    const listener = listen()
    const stalled = deferred()
    const tracked = trackStoreReset(() => stalled.promise)
    vi.advanceTimersByTime(APOLLO_OPERATION_TIMEOUT_MS)
    expect(listener).toHaveBeenCalledTimes(2)
    stalled.resolve()
    await tracked
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('notifies the close of a reset that throws synchronously', () => {
    const listener = listen()
    expect(() =>
      trackStoreReset(() => {
        throw new Error('no client')
      }),
    ).toThrow('no client')
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('does not call a listener after it unsubscribes', async () => {
    const kept = listen()
    const dropped = vi.fn()
    const unsubscribe = subscribeStoreReset(dropped)
    const d = deferred()
    const tracked = trackStoreReset(() => d.promise)
    expect(dropped).toHaveBeenCalledTimes(1)
    unsubscribe()
    d.resolve()
    await tracked
    expect(dropped).toHaveBeenCalledTimes(1)
    expect(kept, 'a sibling listener is unaffected').toHaveBeenCalledTimes(2)
  })
})

describe('a listener that throws', () => {
  const unsubscribes: (() => void)[] = []
  const boom = new Error('listener failed')
  const throwing = () =>
    vi.fn(() => {
      throw boom
    })
  const listen = (listener: () => void) => {
    unsubscribes.push(subscribeStoreReset(listener))
    return listener
  }
  let reported: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.useFakeTimers()
    reported = vi.fn()
    vi.stubGlobal('reportError', reported)
  })
  afterEach(() => {
    for (const unsubscribe of unsubscribes.splice(0)) unsubscribe()
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('on open still runs the reset, still tells the later listeners, and does not strand the window', async () => {
    const first = listen(throwing())
    const later = listen(vi.fn())
    const reset = vi.fn(() => Promise.resolve('refetched'))

    await expect(trackStoreReset(reset)).resolves.toBe('refetched')

    expect(reset).toHaveBeenCalledTimes(1)
    expect(first).toHaveBeenCalledTimes(2)
    expect(later, 'told of both the open and the close').toHaveBeenCalledTimes(2)
    expect(isStoreResetting()).toBe(false)
    expect(reported).toHaveBeenCalledTimes(2)
    expect(reported).toHaveBeenCalledWith(boom)
  })

  it('on close still tells the later listeners', async () => {
    const d = deferred()
    const first = listen(
      vi.fn(() => {
        if (!isStoreResetting()) throw boom
      }),
    )
    const later = listen(vi.fn())
    const tracked = trackStoreReset(() => d.promise)
    expect(later).toHaveBeenCalledTimes(1)
    d.resolve()
    await tracked

    expect(first).toHaveBeenCalledTimes(2)
    expect(later, 'a throw ahead of it does not skip the close').toHaveBeenCalledTimes(2)
    expect(reported).toHaveBeenCalledTimes(1)
  })

  it('on close leaves the reset resolving with its own value', async () => {
    listen(throwing())
    const d = deferred<string>()
    const tracked = trackStoreReset(() => d.promise)
    d.resolve('refetched')
    await expect(tracked).resolves.toBe('refetched')
    expect(isStoreResetting()).toBe(false)
  })

  it('on close leaves the reset rejecting with its own error', async () => {
    listen(throwing())
    const d = deferred()
    const tracked = trackStoreReset(() => d.promise)
    d.reject(new Error('refetch failed'))
    await expect(tracked).rejects.toThrow('refetch failed')
    expect(isStoreResetting()).toBe(false)
  })

  it('on the bound closing the window does not escape the timer', () => {
    listen(throwing())
    const d = deferred()
    const tracked = trackStoreReset(() => d.promise)
    expect(() => vi.advanceTimersByTime(APOLLO_OPERATION_TIMEOUT_MS)).not.toThrow()
    expect(isStoreResetting()).toBe(false)
    d.resolve()
    return tracked
  })

  it('on a synchronous reset failure still surfaces the reset error, not the listener', () => {
    listen(throwing())
    expect(() =>
      trackStoreReset(() => {
        throw new Error('no client')
      }),
    ).toThrow('no client')
    expect(isStoreResetting()).toBe(false)
  })

  it('is rethrown from a microtask where the host has no reportError', async () => {
    vi.stubGlobal('reportError', undefined)
    const queued: (() => void)[] = []
    vi.stubGlobal('queueMicrotask', (callback: () => void) => {
      queued.push(callback)
    })
    listen(throwing())
    const d = deferred()
    const tracked = trackStoreReset(() => d.promise)
    d.resolve()
    await tracked

    expect(queued).toHaveLength(2)
    for (const callback of queued) expect(callback).toThrow(boom)
  })
})

describe('isApolloNavigationError inside a reset window', () => {
  // The property the window exists for: an error whose text matches nothing — a reworded invariant, a code Apollo
  // stopped translating — is still transient while a reset window is open.
  it('classifies an error that matches no pattern as transient while a reset window is open, and not otherwise', async () => {
    const error = new Error(NEVER_NAVIGATION)
    expect(isApolloNavigationError(error)).toBe(false)
    const d = deferred()
    const tracked = trackStoreReset(() => d.promise)
    expect(isApolloNavigationError(error)).toBe(true)
    d.resolve()
    await tracked
    expect(isApolloNavigationError(error)).toBe(false)
  })
})

describe('the reset window is bounded by APOLLO_OPERATION_TIMEOUT_MS', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  // Advancing past the bound closes every share still open; resolving lets each tracked promise settle so none is left
  // pending. Either way storeResetWindow's module-level counter is back at zero for the arms after it.
  const closeWindow = (...pending: Deferred[]) => {
    for (const d of pending) d.resolve()
    vi.advanceTimersByTime(APOLLO_OPERATION_TIMEOUT_MS)
  }

  it('keeps the window open until the bound and closes it at the bound while the reset is still pending', async () => {
    const d = deferred()
    const tracked = trackStoreReset(() => d.promise)
    try {
      vi.advanceTimersByTime(APOLLO_OPERATION_TIMEOUT_MS - 1)
      expect(isStoreResetting()).toBe(true)
      vi.advanceTimersByTime(1)
      expect(isStoreResetting()).toBe(false)
    } finally {
      closeWindow(d)
    }
    await tracked
  })

  it('classifies an unrelated error normally once the bound has elapsed, though it was transient before', async () => {
    const plain = new Error(NEVER_NAVIGATION)
    const combined = new CombinedGraphQLErrors({ errors: [new GraphQLError(NEVER_NAVIGATION)] })
    const d = deferred()
    const tracked = trackStoreReset(() => d.promise)
    try {
      expect(isApolloNavigationError(plain), 'inside the window').toBe(true)
      expect(isApolloNavigationError(combined), 'inside the window').toBe(true)
      vi.advanceTimersByTime(APOLLO_OPERATION_TIMEOUT_MS)
      expect(isApolloNavigationError(plain), 'after the bound').toBe(false)
      expect(isApolloNavigationError(combined), 'after the bound').toBe(false)
    } finally {
      closeWindow(d)
    }
    await tracked
  })

  it('does not double-decrement or swallow the outcome when a stalled reset resolves after the bound', async () => {
    const stalled = deferred<string>()
    const tracked = trackStoreReset(() => stalled.promise)
    try {
      vi.advanceTimersByTime(APOLLO_OPERATION_TIMEOUT_MS)
      expect(isStoreResetting()).toBe(false)
      stalled.resolve('refetched')
      await expect(tracked).resolves.toBe('refetched')

      const next = deferred()
      const trackedNext = trackStoreReset(() => next.promise)
      try {
        expect(isStoreResetting(), 'a new reset after a late settle').toBe(true)
        next.resolve()
        await trackedNext
        expect(isStoreResetting()).toBe(false)
      } finally {
        closeWindow(next)
      }
    } finally {
      closeWindow()
    }
  })

  it('does not double-decrement or swallow the outcome when a stalled reset rejects after the bound', async () => {
    const stalled = deferred()
    const tracked = trackStoreReset(() => stalled.promise)
    try {
      vi.advanceTimersByTime(APOLLO_OPERATION_TIMEOUT_MS)
      expect(isStoreResetting()).toBe(false)
      const outcome = expect(tracked).rejects.toThrow('refetch failed late')
      stalled.reject(new Error('refetch failed late'))
      await outcome

      const next = deferred()
      const trackedNext = trackStoreReset(() => next.promise)
      try {
        expect(isStoreResetting(), 'a new reset after a late rejection').toBe(true)
        next.resolve()
        await trackedNext
        expect(isStoreResetting()).toBe(false)
      } finally {
        closeWindow(next)
      }
    } finally {
      closeWindow(stalled)
    }
  })

  it('leaves no pending timer once a reset settles before the bound', async () => {
    const d = deferred()
    const tracked = trackStoreReset(() => d.promise)
    try {
      expect(vi.getTimerCount(), 'armed while the reset is in flight').toBe(1)
      d.resolve()
      await tracked
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      closeWindow(d)
    }
  })

  it('leaves no pending timer when the reset throws synchronously', () => {
    expect(() =>
      trackStoreReset(() => {
        throw new Error('no client')
      }),
    ).toThrow('no client')
    expect(vi.getTimerCount()).toBe(0)
    expect(isStoreResetting()).toBe(false)
  })

  it('stays open past a healthy reset while an overlapping one stalls, and closes when the stalled one reaches its bound', async () => {
    const stalled = deferred()
    const healthy = deferred()
    const tStalled = trackStoreReset(() => stalled.promise)
    const tHealthy = trackStoreReset(() => healthy.promise)
    try {
      healthy.resolve()
      await tHealthy
      expect(
        isStoreResetting(),
        'the healthy one settled but the stalled one is still in flight',
      ).toBe(true)
      vi.advanceTimersByTime(APOLLO_OPERATION_TIMEOUT_MS - 1)
      expect(isStoreResetting()).toBe(true)
      vi.advanceTimersByTime(1)
      expect(isStoreResetting()).toBe(false)
    } finally {
      closeWindow(stalled, healthy)
    }
    await tStalled
  })

  // Each reset's share closes on its own clock: a start staggered by half the bound separates that from a single timer
  // armed by the first reset, which a same-instant start cannot.
  const STAGGER = Math.floor(APOLLO_OPERATION_TIMEOUT_MS / 2)

  it('closes each stalled reset on its own bound rather than at the bound of the first one', async () => {
    const first = deferred()
    const second = deferred()
    const tFirst = trackStoreReset(() => first.promise)
    let tSecond: Promise<void> | undefined
    try {
      vi.advanceTimersByTime(STAGGER)
      tSecond = trackStoreReset(() => second.promise)

      vi.advanceTimersByTime(APOLLO_OPERATION_TIMEOUT_MS - STAGGER)
      expect(isStoreResetting(), 'the first reached its bound but the second has not').toBe(true)

      vi.advanceTimersByTime(STAGGER - 1)
      expect(isStoreResetting()).toBe(true)
      vi.advanceTimersByTime(1)
      expect(isStoreResetting(), 'the second reached its own bound').toBe(false)
    } finally {
      closeWindow(first, second)
    }
    await tFirst
    await tSecond
  })

  it('does not extend the bound of a stalled reset when a later reset starts and settles', async () => {
    const stalled = deferred()
    const healthy = deferred()
    const tStalled = trackStoreReset(() => stalled.promise)
    try {
      vi.advanceTimersByTime(STAGGER)
      const tHealthy = trackStoreReset(() => healthy.promise)
      healthy.resolve()
      await tHealthy
      expect(isStoreResetting(), 'the stalled one is still inside its bound').toBe(true)

      vi.advanceTimersByTime(APOLLO_OPERATION_TIMEOUT_MS - STAGGER)
      expect(isStoreResetting(), 'the stalled one reached its own bound').toBe(false)
    } finally {
      closeWindow(stalled, healthy)
    }
    await tStalled
  })

  it('keeps the bound finite and positive, since an infinite one would arm a timer that fires almost at once', () => {
    expect(Number.isFinite(APOLLO_OPERATION_TIMEOUT_MS)).toBe(true)
    expect(APOLLO_OPERATION_TIMEOUT_MS).toBeGreaterThan(0)
  })
})

const ROOT = fileURLToPath(new URL('../../../../../', import.meta.url))
const SOURCE_ROOTS = readdirSync(join(ROOT, 'packages')).map((p) => join('packages', p, 'src'))
const SKIP_DIR = new Set(['node_modules', '__tests__'])
const SKIP_FILE = /\.(test|stories|stories\.shared)\.tsx?$|storeResetWindow\.ts$/
// Generous because the walk reads every source file and slows down when the whole suite runs in parallel.
const SCAN_BUDGET_MS = 20_000

function* sourceFiles(dir: string): Generator<string> {
  let entries: string[]
  try {
    entries = readdirSync(dir)
  } catch {
    return
  }
  for (const name of entries) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      if (!SKIP_DIR.has(name)) yield* sourceFiles(full)
    } else if (/\.tsx?$/.test(name) && !SKIP_FILE.test(name)) {
      yield full
    }
  }
}

// A component that calls a navigation classifier in its own render is cached by the React Compiler on its other inputs, so it never sees the reset window
// close and keeps the verdict it reached inside it: render code reads useQuery's `navigationTransient` instead. Only modules that classify outside a
// component's render memo may import the classifiers, and they are named here.
const CLASSIFIERS = new Set(['isApolloNavigationError', 'isRecoveringNavigationError'])
const CLASSIFIER_MODULE_IMPORT =
  /\b(?:import|export)\s+(?:type\s+)?(\*(?:\s+as\s+\w+)?|\{[^}]*\})\s*from\s*['"][^'"]*\/apolloNavigationErrors(?:\.tsx?)?['"]/g
const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g
const LINE_COMMENT = /^\s*\/\/.*$/gm
const CLASSIFIER_IMPORT_ALLOWLIST = new Set([
  'packages/ui/src/apollo/captureApolloError.ts',
  'packages/ui/src/apollo/useQuery.tsx',
])

// The classifiers a module imports from apolloNavigationErrors; a namespace import counts as all of them, since its clause is not a name list to read.
const importedClassifiers = (source: string): string[] => {
  const code = source.replace(BLOCK_COMMENT, '').replace(LINE_COMMENT, '')
  return [...code.matchAll(CLASSIFIER_MODULE_IMPORT)].flatMap(([, clause = '']) => {
    if (clause.startsWith('*')) return [...CLASSIFIERS]
    return clause
      .slice(1, -1)
      .split(',')
      .map(
        (specifier) =>
          specifier
            .trim()
            .replace(/^type\s+/, '')
            .split(/\s+as\s+/)[0],
      )
      .filter((name): name is string => !!name && CLASSIFIERS.has(name))
  })
}

describe('importedClassifiers', () => {
  const FROM = "from '@alienfast/common/apollo/apolloNavigationErrors'"

  it.each([
    ['a single import', `import { isApolloNavigationError } ${FROM}`, ['isApolloNavigationError']],
    [
      'a multi-line import',
      `import {\n  isApolloNavigationError,\n  isRecoveringNavigationError,\n} ${FROM}`,
      ['isApolloNavigationError', 'isRecoveringNavigationError'],
    ],
    [
      'an aliased import',
      `import { isRecoveringNavigationError as recovering } ${FROM}`,
      ['isRecoveringNavigationError'],
    ],
    [
      'a type-qualified specifier',
      `import { type isApolloNavigationError } ${FROM}`,
      ['isApolloNavigationError'],
    ],
    [
      'a relative specifier',
      "import { isApolloNavigationError } from './apolloNavigationErrors.ts'",
      ['isApolloNavigationError'],
    ],
    [
      'a namespace import',
      `import * as navigation ${FROM}`,
      ['isApolloNavigationError', 'isRecoveringNavigationError'],
    ],
    ['a re-export', `export { isApolloNavigationError } ${FROM}`, ['isApolloNavigationError']],
    [
      'a star re-export',
      `export * ${FROM}`,
      ['isApolloNavigationError', 'isRecoveringNavigationError'],
    ],
  ])('finds %s', (_name, source, expected) => {
    expect(importedClassifiers(source)).toEqual(expected)
  })

  it.each([
    ['another export of the module', `import { APOLLO_SENTRY_IGNORE_PATTERNS } ${FROM}`],
    ['a block comment', `/**\n * import { isApolloNavigationError } ${FROM}\n */`],
    ['a line comment', `// import { isApolloNavigationError } ${FROM}`],
    ['another module', "import { isApolloNavigationTransient } from './captureApolloError.ts'"],
    ['an empty source', ''],
  ])('ignores %s', (_name, source) => {
    expect(importedClassifiers(source)).toEqual([])
  })
})

describe('only the allowlisted modules import a navigation classifier', () => {
  it('finds no other importer in a non-test module', { timeout: SCAN_BUDGET_MS }, () => {
    const importers = new Set<string>()
    for (const root of SOURCE_ROOTS) {
      for (const file of sourceFiles(join(ROOT, root))) {
        if (importedClassifiers(readFileSync(file, 'utf-8')).length > 0) {
          importers.add(file.slice(ROOT.length))
        }
      }
    }
    expect(
      [...importers].filter((file) => !CLASSIFIER_IMPORT_ALLOWLIST.has(file)),
      "read useQuery's `navigationTransient` instead of classifying `error` in render",
    ).toEqual([])
    expect(
      [...CLASSIFIER_IMPORT_ALLOWLIST].filter((file) => !importers.has(file)),
      'an allowlisted module no longer imports a classifier, or the walk no longer reaches it',
    ).toEqual([])
  })
})
