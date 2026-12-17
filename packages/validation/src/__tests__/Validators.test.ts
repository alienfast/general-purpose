/**
 * WHY: every validator's `initialValue` short-circuit depends on `Validators.createFieldValidator` deriving `initialValue` RAW off
 * `initialValues` (a plain `getIn`) — but the validators' own tests hand-build `{ context: { initialValue } }` directly, and none drive a
 * padded stored value through Validators.ts. A "normalizing" edit there (`getIn(initialValues, fieldName)?.trim()`) would go untested by
 * any of them.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@alienfast/ui/host', () => ({
  getHost: () => ({ createUrl: () => 'https://api.example.test/validators/uniqueness' }),
}))

vi.mock('@alienfast/common/Fetch', () => ({
  get: vi.fn(),
}))

vi.mock('@alienfast/logger', () => ({
  Logger: { get: () => ({ debug: () => {}, dump: () => '', isDebugEnabled: () => false }) },
}))

import * as Fetch from '@alienfast/common/Fetch'
import { Validators } from '../base/Validators.ts'
import { string } from '../base/yup.ts'
import '../uniqueOrSelf.ts'

const get = vi.mocked(Fetch.get)

const serverSays = (valid: boolean) => {
  get.mockResolvedValue({ json: async () => ({ valid }) } as unknown as Awaited<
    ReturnType<typeof Fetch.get>
  >)
}

// `t` is never invoked on the passing paths these tests exercise (runValidator only calls it to translate a thrown error's message).
const t = ((key: string) => key) as unknown as Parameters<typeof Validators.createFieldValidator>[3]

beforeEach(() => {
  get.mockReset()
})

describe('Validators.createFieldValidator', () => {
  it('derives initialValue raw off initialValues, so an unedited padded stored value short-circuits without a server call', async () => {
    serverSays(false)
    const schema = string().uniqueOrSelf('User')
    const validate = Validators.createFieldValidator(schema, 'id-1', 'email', t, {
      context: { initialValues: { email: '  bob@example.com  ' } },
    })

    const result = await validate('  bob@example.com  ', {})
    expect(result).toBeUndefined()
    expect(get).not.toHaveBeenCalled()
  })

  // The discriminating case: if initialValue were trimmed at derivation, this genuine edit (padding removed) would collapse onto the
  // trimmed stored value and wrongly short-circuit. With the raw derivation, neither short-circuit arm matches, so the server IS asked.
  it('still asks the server for a genuine edit that only removes the stored value padding', async () => {
    serverSays(true)
    const schema = string().uniqueOrSelf('User')
    const validate = Validators.createFieldValidator(schema, 'id-1', 'email', t, {
      context: { initialValues: { email: '  bob@example.com  ' } },
    })

    const result = await validate('bob@example.com', {})
    expect(result).toBeUndefined()
    expect(get).toHaveBeenCalledTimes(1)
  })

  // A class-mode uniqueOrSelf never sends `id`, so an `id` the loaded values lack must not withdraw the short-circuit: asking the
  // server would match the user's own row and disable Submit.
  it('keeps a class-mode short-circuit when the live parent carries an id the loaded one lacks', async () => {
    serverSays(false)
    const validate = Validators.createFieldValidator(
      string().uniqueOrSelf('User'),
      'id-1',
      'email',
      t,
      {
        context: { initialValues: { email: 'bob@example.com' } },
      },
    )

    expect(
      await validate('bob@example.com', { email: 'bob@example.com', id: 'u-1' }),
    ).toBeUndefined()
    expect(get).not.toHaveBeenCalled()
  })
})

/**
 * WHY: a field validator's whole cross-field surface — every `.when()` and every custom `.test()` reading
 * `this.parent` — goes silently inert if `parent` is captured when the field builds its validator, which happens
 * before `<Form>`'s FormSpy ever assigns it, or if the memo key holds only the field's own value, so a sibling edit
 * cannot re-trigger anything. These pin both halves, plus the property that keeps it affordable: a field declaring no
 * dependency does not re-run for a sibling.
 */
describe('cross-field validation through the live form values', () => {
  const parentSeen: unknown[] = []
  const runCount = { n: 0 }

  const probeSchema = () =>
    string()
      .nullable()
      .test('probe', 'probe', function (this: any) {
        parentSeen.push(this.parent)
        runCount.n++
        return true
      })

  beforeEach(() => {
    parentSeen.length = 0
    runCount.n = 0
  })

  it('hands the validator the live values final-form passes, not a mount-time snapshot', async () => {
    const validate = Validators.createFieldValidator(probeSchema(), 'id-1', 'endAt', t, {})
    await validate('2020-01-01', { endAt: '2020-01-01', startAt: '2021-06-01' })
    expect(parentSeen[0]).toEqual({ endAt: '2020-01-01', startAt: '2021-06-01' })
  })

  it('does NOT re-run for a sibling change when the field declares no dependency', async () => {
    const validate = Validators.createFieldValidator(probeSchema(), 'id-1', 'endAt', t, {})
    await validate('2020-01-01', { endAt: '2020-01-01', startAt: '2021-06-01' })
    await validate('2020-01-01', { endAt: '2020-01-01', startAt: '1999-01-01' })
    expect(runCount.n).toBe(1)
  })

  it('re-runs for a sibling change the field declared with dependsOn', async () => {
    const validate = Validators.createFieldValidator(
      probeSchema().dependsOn('startAt'),
      'id-1',
      'endAt',
      t,
      {},
    )
    await validate('2020-01-01', { endAt: '2020-01-01', startAt: '2021-06-01' })
    await validate('2020-01-01', { endAt: '2020-01-01', startAt: '1999-01-01' })
    expect(runCount.n).toBe(2)
    expect(parentSeen[1]).toEqual({ endAt: '2020-01-01', startAt: '1999-01-01' })
  })

  it('picks up a .when() sibling without any declaration, since yup records those itself', async () => {
    const schema = string()
      .nullable()
      .when('a', ([a], s) => (a === 'X' ? s.required() : s))
    const validate = Validators.createFieldValidator(schema, 'id-1', 'b', t, {})
    expect(await validate('', { a: 'not-x', b: '' })).toBeUndefined()
    expect(await validate('', { a: 'X', b: '' })).toBeDefined()
  })
})
