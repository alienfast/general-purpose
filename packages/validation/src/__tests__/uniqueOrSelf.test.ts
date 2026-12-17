/**
 * WHY: pins this validator's own server round trip and its wiring to the shared `initialValue` short-circuit (initialValueTest.test.ts owns
 * the short-circuit matrix, including both whitespace arms and the empty guard).
 *
 * For a schema that passes a class, that short-circuit IS the entire "orSelf" behavior: the query builder sends `id` and `class` mutually
 * exclusively, so the server cannot exclude the record itself. When the short-circuit fails, the user's own row matches and `valid: false`
 * comes back — hence the `get` call-count assertions rather than a bare `valid` check.
 *
 * Everything goes through the real `string().uniqueOrSelf()` schema, never the test callback directly: the `.trim()` transform lives
 * outside this validator's file, so the real schema is the only place its effect is visible.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'

// Module mocks (hoisted before imports resolve). This package runs under `environment: 'node'` with no jsdom and no setup files.
vi.mock('@alienfast/ui/host', () => ({
  getHost: () => ({ createUrl: () => 'https://api.example.test/validators/uniqueness' }),
}))

// `@alienfast/common/Fetch` is the seam rather than `@buttercup/fetch`: mocking here skips FetchResponse's constructor, and under node
// `@buttercup/fetch` resolves to node-fetch — so stubbing globalThis.fetch would intercept nothing.
vi.mock('@alienfast/common/Fetch', () => ({
  get: vi.fn(),
}))

import * as Fetch from '@alienfast/common/Fetch'

import { string } from '../base/yup.ts'
import '../uniqueOrSelf.ts'

const get = vi.mocked(Fetch.get)

const serverSays = (valid: boolean) => {
  get.mockResolvedValue({ json: async () => ({ valid }) } as unknown as Awaited<
    ReturnType<typeof Fetch.get>
  >)
}

// A class argument is mandatory — without one the validator requires `parent.id` and throws.
const schema = string().uniqueOrSelf('User')

const validate = async (value: string, initialValue: string | undefined): Promise<boolean> =>
  schema.validate(value, { context: { initialValue } }).then(
    () => true,
    () => false,
  )

beforeEach(() => {
  get.mockReset()
})

describe('string().uniqueOrSelf() through the real schema', () => {
  describe('the unchanged-since-load short-circuit', () => {
    // The server is primed to REJECT so a short-circuit that fails to fire cannot pass by accident.
    it('accepts a stored value with surrounding whitespace without asking the server', async () => {
      serverSays(false)
      expect(await validate('  bob@example.com  ', '  bob@example.com  ')).toBe(true)
      expect(get).not.toHaveBeenCalled()
    })
  })

  describe('a value that genuinely changed', () => {
    it('accepts it when the server reports it unique', async () => {
      serverSays(true)
      expect(await validate('new@example.com', 'old@example.com')).toBe(true)
      expect(get).toHaveBeenCalledTimes(1)
    })

    it('rejects it when the server reports a collision', async () => {
      serverSays(false)
      expect(await validate('taken@example.com', 'old@example.com')).toBe(false)
      expect(get).toHaveBeenCalledTimes(1)
    })

    it('sends the trimmed value, never the raw one', async () => {
      serverSays(true)
      await validate('  new@example.com  ', 'old@example.com')
      expect(get).toHaveBeenCalledTimes(1)
      // encodeURIComponent turns `@` into `%40` — this still pins that the TRIMMED value is what's sent, now in its encoded form.
      expect(get.mock.calls[0]?.[0]).toContain('?value=new%40example.com&')
    })

    // An un-encoded `&` in the value would forge extra query params (e.g. a second `attribute=`).
    it('escapes a value that would otherwise inject extra query parameters', async () => {
      serverSays(true)
      await validate('foo&attribute=id', 'old@example.com')
      expect(get.mock.calls[0]?.[0]).toContain('?value=foo%26attribute%3Did&')
    })
  })
})
