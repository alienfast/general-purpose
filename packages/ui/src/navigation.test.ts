import { describe, expect, it } from 'vitest'

import { firstPathSegment, safeRedirectPath } from './navigation.ts'

describe('firstPathSegment', () => {
  it.each([
    ['/', ''],
    ['/?x=1', ''],
    ['/#a', ''],
    ['/acme', 'acme'],
    ['/acme/widgets', 'acme'],
    ['/dashboard?x=1', 'dashboard'],
    ['/dashboard#x', 'dashboard'],
  ])('segments %j as %j', (path, expected) => {
    expect(firstPathSegment(path)).toBe(expected)
  })
})

describe('safeRedirectPath', () => {
  describe('accepts safe paths (returns the input unchanged)', () => {
    it('accepts a simple tenant-relative path', () => {
      expect(safeRedirectPath('/widgets')).toBe('/widgets')
    })

    it('accepts a nested tenant path', () => {
      expect(safeRedirectPath('/acme/dashboard')).toBe('/acme/dashboard')
    })

    it('accepts /apixyz (first segment is apixyz, not api — no false positive)', () => {
      expect(safeRedirectPath('/apixyz')).toBe('/apixyz')
    })

    it('accepts /apixyz/nested', () => {
      expect(safeRedirectPath('/apixyz/nested')).toBe('/apixyz/nested')
    })
  })

  describe('rejects — existing cross-origin guards', () => {
    it('rejects null', () => {
      expect(safeRedirectPath(null)).toBeNull()
    })

    it('rejects undefined', () => {
      expect(safeRedirectPath(undefined)).toBeNull()
    })

    it('rejects empty string', () => {
      expect(safeRedirectPath('')).toBeNull()
    })

    it('rejects a relative path with no leading slash', () => {
      expect(safeRedirectPath('relative')).toBeNull()
    })

    it('rejects protocol-relative URL (//evil.com)', () => {
      expect(safeRedirectPath('//evil.com')).toBeNull()
    })

    it('rejects backslash-prefixed URL (/\\evil.com)', () => {
      expect(safeRedirectPath('/\\evil.com')).toBeNull()
    })

    it('rejects an absolute http:// URL (canonical open-redirect payload)', () => {
      expect(safeRedirectPath('http://evil.com')).toBeNull()
    })

    it('rejects an absolute https:// URL (canonical open-redirect payload)', () => {
      expect(safeRedirectPath('https://evil.com')).toBeNull()
    })
  })

  describe('rejects — new /api/* guard', () => {
    it('rejects /api (bare segment)', () => {
      expect(safeRedirectPath('/api')).toBeNull()
    })

    it('rejects /api/foo', () => {
      expect(safeRedirectPath('/api/foo')).toBeNull()
    })

    it('rejects /api/foo?x=1 (query string does not bypass guard)', () => {
      expect(safeRedirectPath('/api/foo?x=1')).toBeNull()
    })

    it('rejects /api/session', () => {
      expect(safeRedirectPath('/api/session')).toBeNull()
    })

    it('rejects /api#fragment', () => {
      expect(safeRedirectPath('/api#fragment')).toBeNull()
    })
  })

  describe('rejects — control-character bypass (TAB/LF/CR stripped by WHATWG URL parser)', () => {
    it('rejects /\\t//evil.com (verified exploit: TAB at index 1 collapses to ///evil.com → cross-origin)', () => {
      expect(safeRedirectPath('/\t//evil.com')).toBeNull()
    })

    it('rejects /\\n//evil.com (LF at index 1 collapses to ///evil.com → cross-origin)', () => {
      expect(safeRedirectPath('/\n//evil.com')).toBeNull()
    })

    it('rejects /\\r//evil.com (CR at index 1 collapses to ///evil.com → cross-origin)', () => {
      expect(safeRedirectPath('/\r//evil.com')).toBeNull()
    })

    it('rejects /widgets\\t/x (TAB embedded later in an otherwise-safe path — guard checks the whole string)', () => {
      expect(safeRedirectPath('/widgets\t/x')).toBeNull()
    })
  })

  describe('/api guard scope boundary — deliberately NOT rejected (matches Next.js routing)', () => {
    // safeRedirectPath only rejects the literal lowercase `api` first segment. `/API/foo` and `/api%2Ffoo` begin with a single `/`
    // (same-origin — no open-redirect) and don't match the lowercase, non-encoded `/api` route group, so neither reaches a real API
    // handler. This mirrors Next.js's case- and encoding-sensitive /api routing; these variants are deliberately left alone.
    it('allows /API/foo (uppercase — first segment is API, not api)', () => {
      expect(safeRedirectPath('/API/foo')).toBe('/API/foo')
    })

    it('allows /api%2Ffoo (percent-encoded slash — first segment is the literal api%2Ffoo)', () => {
      expect(safeRedirectPath('/api%2Ffoo')).toBe('/api%2Ffoo')
    })
  })
})
