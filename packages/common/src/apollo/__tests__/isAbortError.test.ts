import { describe, expect, it } from 'vitest'
import { isAbortError } from '../isAbortError.ts'

describe('isAbortError', () => {
  it('is true for a DOMException AbortError whatever its message says', () => {
    expect(isAbortError(new DOMException('xyzzy unlisted wording', 'AbortError'))).toBe(true)
  })

  it('is true for the plain Error Apollo builds where DOMException is missing', () => {
    expect(isAbortError(Object.assign(new Error('x'), { name: 'AbortError' }))).toBe(true)
  })

  it('is false for a plain Error, a fetch failure, a differently named DOMException, a string and null', () => {
    expect(isAbortError(new Error('The operation was aborted.'))).toBe(false)
    expect(isAbortError(new TypeError('Failed to fetch'))).toBe(false)
    expect(isAbortError(new DOMException('timed out', 'TimeoutError'))).toBe(false)
    expect(isAbortError('AbortError')).toBe(false)
    expect(isAbortError(null)).toBe(false)
    expect(isAbortError(undefined)).toBe(false)
  })
})
