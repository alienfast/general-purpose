import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { CombinedGraphQLErrors } from '@apollo/client'
import { GraphQLError } from 'graphql'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  APOLLO_NAVIGATION_ERROR_PATTERNS,
  APOLLO_SENTRY_IGNORE_PATTERNS,
  isApolloNavigationError,
  isRecoveringNavigationError,
} from '../apolloNavigationErrors.ts'
import { trackStoreReset } from '../storeResetWindow.ts'

const STORE_RESET_WORDING = 'Store reset while query was in flight'

const combined = (message: string) =>
  new CombinedGraphQLErrors({ errors: [new GraphQLError(message)] })

// Resolve the INSTALLED @apollo/client on disk rather than a fixture that imitates it: the whole point is that the code
// number is positional and moves between patch releases, so the only honest source for "which error does a store reset
// throw" is the package this tree actually resolves. invariantErrorCodes.js is not on Apollo's exports map, and the
// production invariant build is behind the `default` condition that vitest's `development` resolution would skip, so
// both are imported by absolute path from the package directory.
const apolloDir = dirname(createRequire(import.meta.url).resolve('@apollo/client/package.json'))
const apolloVersion = (
  createRequire(import.meta.url)('@apollo/client/package.json') as { version: string }
).version

type ErrorCodes = Record<string, { message?: string }>
type ProductionInvariant = { newInvariantError: (code: number) => Error }

let errorCodes: ErrorCodes
let production: ProductionInvariant

beforeAll(async () => {
  errorCodes = (
    (await import(join(apolloDir, 'invariantErrorCodes.js'))) as { errorCodes: ErrorCodes }
  ).errorCodes
  production = (await import(
    join(apolloDir, 'utilities/invariant/index.js')
  )) as ProductionInvariant
})

const storeResetCode = (): number => {
  const hit = Object.entries(errorCodes).find(([, def]) =>
    def.message?.startsWith(STORE_RESET_WORDING),
  )
  expect(
    hit,
    `@apollo/client@${apolloVersion} no longer defines an invariant starting "${STORE_RESET_WORDING}"`,
  ).toBeDefined()
  return Number(hit?.[0])
}

describe('isApolloNavigationError — wording fallback', () => {
  it('returns true for each string in APOLLO_NAVIGATION_ERROR_PATTERNS', () => {
    for (const pattern of APOLLO_NAVIGATION_ERROR_PATTERNS) {
      expect(isApolloNavigationError(new Error(pattern)), `should match "${pattern}"`).toBe(true)
    }
  })

  // Literal, not drawn from the array: the loop above passes whether or not WebKit's wording is in the list, so it
  // cannot catch its omission. The bare string is what the pattern list itself carries; the TypeError-prefixed form is
  // what String(error) produces, which resolveApolloErrorMessage falls back to. Both must classify.
  it('returns true for WebKit\'s fetch failure, "Load failed"', () => {
    expect(isApolloNavigationError(new TypeError('Load failed'))).toBe(true)
    expect(isApolloNavigationError(new Error('TypeError: Load failed'))).toBe(true)
  })

  // The production path, end to end: the error Apollo itself constructs for a store reset, from its production
  // invariant build, is readable — because importing apolloNavigationErrors loaded the wording table — and classifies.
  // Reddens if Apollo rewords the invariant (storeResetCode finds nothing) or if the readable-message load stops
  // reaching the production build; stays green across any renumbering, which is the failure this replaces. Passed
  // directly rather than re-wrapped — the object path Apollo actually hands useQuery.
  it('classifies the store-reset error the installed @apollo/client constructs in its production build', () => {
    const error = production.newInvariantError(storeResetCode())
    expect(error.message).toContain(STORE_RESET_WORDING)
    expect(error.message).not.toContain('go.apollo.dev/c/err#')
    expect(isApolloNavigationError(error)).toBe(true)
    expect(isRecoveringNavigationError(error)).toBe(true)
  })

  it('does not classify a neighbouring production invariant that is not a navigation transient', () => {
    const code = storeResetCode()
    // Pick the nearest code whose wording is not in the pattern list, so the negative case tracks renumbering too.
    const other = Object.entries(errorCodes).find(
      ([n, def]) =>
        Number(n) !== code &&
        def.message !== undefined &&
        !APOLLO_NAVIGATION_ERROR_PATTERNS.some((p) => def.message?.includes(p)),
    )
    expect(other).toBeDefined()
    expect(isApolloNavigationError(production.newInvariantError(Number(other?.[0])))).toBe(false)
  })

  // Literal arms for the other two engines, for the same reason as WebKit's above: the loop passes whatever the array holds.
  it('returns true for Chromium\'s fetch failure, "Failed to fetch"', () => {
    expect(isApolloNavigationError(new TypeError('Failed to fetch'))).toBe(true)
  })

  it('returns true for Gecko\'s fetch failure, "NetworkError when attempting to fetch resource."', () => {
    expect(
      isApolloNavigationError(new TypeError('NetworkError when attempting to fetch resource.')),
    ).toBe(true)
  })

  // An abort classifies by its AbortError name, so a message no pattern lists must still classify: the engine's own
  // abort wording ("The operation was aborted.", "signal is aborted without reason") matches nothing in the list.
  it('classifies a DOMException AbortError whose message matches no listed wording', () => {
    expect(isApolloNavigationError(new DOMException('xyzzy unlisted wording', 'AbortError'))).toBe(
      true,
    )
  })

  it('returns false for a random application error', () => {
    expect(isApolloNavigationError(new Error('Some random application error'))).toBe(false)
  })
})

describe('isApolloNavigationError', () => {
  // Same pattern string, two shapes: a CombinedGraphQLErrors whose joined SERVER message merely CONTAINS the pattern
  // must never classify as transient, while a bare platform error carrying the identical text still must —
  // the pair is only capable of distinguishing shape, never wording, since the string itself never varies.
  for (const pattern of [
    'Failed to fetch',
    'NetworkError when attempting to fetch resource',
    'Load failed',
  ]) {
    it(`excludes a CombinedGraphQLErrors containing "${pattern}" but still classifies a bare error with it`, () => {
      expect(isApolloNavigationError(combined(`Server rejected the request: ${pattern}`))).toBe(
        false,
      )
      expect(isApolloNavigationError(new TypeError(pattern))).toBe(true)
    })
  }

  // The deliberate ordering decision: the reset window comes first, so a store reset we initiated marks EVERY error
  // transient while it is open — even a completed CombinedGraphQLErrors response, which the SAME error is excluded
  // from by shape once the window closes. Wrapped in try/finally: a failing expect here must still resolve the
  // tracked reset, or storeResetWindow's inFlight counter stays at 1 for the rest of the file.
  it('classifies a CombinedGraphQLErrors as transient inside a reset window, but excludes it outside one', async () => {
    const error = combined('Some wording Apollo has never used')
    expect(isApolloNavigationError(error)).toBe(false)

    let resolve!: () => void
    const pending = new Promise<void>((res) => {
      resolve = res
    })
    const tracked = trackStoreReset(() => pending)
    try {
      expect(isApolloNavigationError(error)).toBe(true)
    } finally {
      resolve()
    }
    await tracked
  })
})

// The cancelled-request subset: what a caller may wait out. The engine fetch-failure wordings are navigation transients too but not recovering, since a
// browser raises them for an edge answer without CORS headers (an outage or a rate limit) as well.
describe('isRecoveringNavigationError', () => {
  it.each([
    { error: () => new DOMException('xyzzy unlisted wording', 'AbortError'), name: 'an abort' },
    { error: () => new Error(STORE_RESET_WORDING), name: 'the store-reset wording' },
    { error: () => new Error('Network request aborted'), name: "'Network request aborted'" },
  ])('classifies $name as recovering', ({ error }) => {
    expect(isRecoveringNavigationError(error())).toBe(true)
  })

  it.each([
    'Failed to fetch (api.example.com)',
    'NetworkError when attempting to fetch resource. (api.example.com)',
    'Load failed (api.example.com)',
  ])(
    'does not classify the fetch failure "%s" as recovering, though it is a navigation error',
    (message) => {
      const error = new TypeError(message)
      expect(isApolloNavigationError(error)).toBe(true)
      expect(isRecoveringNavigationError(error)).toBe(false)
    },
  )

  it('excludes a CombinedGraphQLErrors containing a recovering wording, and a plain application error', () => {
    expect(isRecoveringNavigationError(combined(`Server said: ${STORE_RESET_WORDING}`))).toBe(false)
    expect(isRecoveringNavigationError(new Error('Some random application error'))).toBe(false)
  })

  it('classifies any error as recovering inside a reset window', async () => {
    let resolve!: () => void
    const pending = new Promise<void>((res) => {
      resolve = res
    })
    const tracked = trackStoreReset(() => pending)
    try {
      expect(isRecoveringNavigationError(new TypeError('Failed to fetch'))).toBe(true)
    } finally {
      resolve()
    }
    await tracked
  })
})

describe('APOLLO_SENTRY_IGNORE_PATTERNS', () => {
  // Standalone literals rather than a loop over the source array: a loop is satisfied by whatever the array holds, so it cannot catch a wording being
  // dropped from the exclusion group.
  it('excludes Chromium\'s fetch failure, "Failed to fetch"', () => {
    expect(APOLLO_SENTRY_IGNORE_PATTERNS).not.toContain('Failed to fetch')
  })

  it('excludes Gecko\'s fetch failure, "NetworkError when attempting to fetch resource"', () => {
    expect(APOLLO_SENTRY_IGNORE_PATTERNS).not.toContain(
      'NetworkError when attempting to fetch resource',
    )
  })

  it('excludes WebKit\'s fetch failure, "Load failed"', () => {
    expect(APOLLO_SENTRY_IGNORE_PATTERNS).not.toContain('Load failed')
  })

  it('is exactly the two non-fetch-failure patterns', () => {
    expect(APOLLO_SENTRY_IGNORE_PATTERNS).toEqual([
      'Network request aborted',
      'Store reset while query was in flight',
    ])
  })
})
