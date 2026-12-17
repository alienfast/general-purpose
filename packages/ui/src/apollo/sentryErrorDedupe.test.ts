/**
 * WHY: Unit tests for the dedupe guard for Sentry captures.
 * Verifies the window boundary, non-refresh-on-suppress contract, distinct key
 * independence, and reset behaviour.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { resetMutationErrorDedupe, shouldCaptureMutationError } from './sentryErrorDedupe.ts'

// ─── Setup/teardown ───────────────────────────────────────────────────────────

beforeEach(() => {
  resetMutationErrorDedupe()
})

afterEach(() => {
  resetMutationErrorDedupe()
})

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('shouldCaptureMutationError', () => {
  it('case 1: within window — first call true, second call (4999 ms later) false', () => {
    expect(shouldCaptureMutationError('TestMutation:Network error', 1000)).toBe(true)
    expect(shouldCaptureMutationError('TestMutation:Network error', 1000 + 4999)).toBe(false)
  })

  it('case 2: window elapsed — first call true, second call (5000 ms later) true', () => {
    expect(shouldCaptureMutationError('TestMutation:Network error', 1000)).toBe(true)
    expect(shouldCaptureMutationError('TestMutation:Network error', 1000 + 5000)).toBe(true)
  })

  it('case 3: distinct keys at same timestamp — both true', () => {
    const now = 2000
    expect(shouldCaptureMutationError('OpA:Error one', now)).toBe(true)
    expect(shouldCaptureMutationError('OpB:Error two', now)).toBe(true)
  })

  it('case 4: suppressed hit does NOT slide the window', () => {
    // t=1000: first capture (true)
    expect(shouldCaptureMutationError('TestMutation:Request timed out', 1000)).toBe(true)
    // t=3000: suppressed (false, within 5 s window from t=1000)
    expect(shouldCaptureMutationError('TestMutation:Request timed out', 3000)).toBe(false)
    // t=6000: window has elapsed relative to the FIRST capture at t=1000 (6000-1000=5000 >= 5000)
    expect(shouldCaptureMutationError('TestMutation:Request timed out', 6000)).toBe(true)
  })

  it('case 5: resetMutationErrorDedupe clears state — same key captures again immediately', () => {
    expect(shouldCaptureMutationError('TestMutation:error', 1000)).toBe(true)
    // Within window without reset → suppressed
    expect(shouldCaptureMutationError('TestMutation:error', 1500)).toBe(false)
    resetMutationErrorDedupe()
    // After reset → captures again
    expect(shouldCaptureMutationError('TestMutation:error', 1500)).toBe(true)
  })
})
