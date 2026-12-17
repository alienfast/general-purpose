/**
 * WHY: pins this validator's own server round trip and its wiring to the shared `initialValue` short-circuit (initialValueTest.test.ts owns
 * the short-circuit matrix). Reuses uniqueOrSelf.test.ts's `@alienfast/common/Fetch` mock, the
 * network seam both validators share.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'

// Module mocks (hoisted before imports resolve). This package runs under `environment: 'node'` with no jsdom and no setup files.
vi.mock('@alienfast/ui/host', () => ({
  getHost: () => ({ createUrl: () => 'https://api.example.test/validators/phone' }),
}))

vi.mock('@alienfast/common/Fetch', () => ({
  get: vi.fn(),
}))

import * as Fetch from '@alienfast/common/Fetch'

import { string } from '../base/yup.ts'
import '../remotePhone.ts'

const get = vi.mocked(Fetch.get)

const serverSays = (valid: boolean) => {
  get.mockResolvedValue({ json: async () => ({ valid }) } as unknown as Awaited<
    ReturnType<typeof Fetch.get>
  >)
}

const schema = string().remotePhone()

const validate = async (value: string, initialValue: string | undefined): Promise<boolean> =>
  schema.validate(value, { context: { initialValue } }).then(
    () => true,
    () => false,
  )

beforeEach(() => {
  get.mockReset()
})

describe('string().remotePhone() through the real schema', () => {
  describe('the unchanged-since-load short-circuit', () => {
    // The server is primed to REJECT so a short-circuit that fails to fire cannot pass by accident.
    it('accepts a stored value with surrounding whitespace without asking the server', async () => {
      serverSays(false)
      expect(await validate('  2125550123  ', '  2125550123  ')).toBe(true)
      expect(get).not.toHaveBeenCalled()
    })
  })

  describe('a value that genuinely changed', () => {
    it('accepts it when the server reports it valid', async () => {
      serverSays(true)
      expect(await validate('2125550123', 'old')).toBe(true)
      expect(get).toHaveBeenCalledTimes(1)
    })

    it('rejects it when the server reports it invalid', async () => {
      serverSays(false)
      expect(await validate('2125550123', 'old')).toBe(false)
      expect(get).toHaveBeenCalledTimes(1)
    })
  })

  // An un-encoded `&` in the value would forge extra query params — see uniqueOrSelf.test.ts's parallel case.
  it('escapes a value that would otherwise inject extra query parameters', async () => {
    serverSays(true)
    await validate('foo&value=x', 'old')
    expect(get.mock.calls[0]?.[0]).toContain('?value=foo%26value%3Dx')
  })
})
