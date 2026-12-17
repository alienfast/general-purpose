/**
 * WHY: pins the skeleton every custom string validator shares at its single home — the empty guard, the missing-context throw, both arms of
 * the `initialValue` short-circuit, the sibling arm that withdraws it, and what the predicate receives and returns. The per-validator
 * suites keep one short-circuit wiring case each and do not repeat this matrix.
 *
 * Every predicate in the guard and short-circuit arms rejects, so a guard that fails to fire cannot pass by accident. The short-circuit
 * arms run through the real string factory because its `.trim()` transform (base/yup.ts) is what makes `value` and `originalValue` diverge.
 */

import { describe, expect, it, type Mock, vi } from 'vitest'
import { type AnySchema, object, type TestContext } from 'yup'

import { string } from '../base/yup.ts'
import '../dependsOn.ts'
import { initialValueTest } from '../initialValueTest.ts'

const rejectingSync = () => vi.fn<(...args: any[]) => boolean>(() => false)
const rejectingAsync = () => vi.fn<(...args: any[]) => Promise<boolean>>(async () => false)

const schemaFor = (predicate: Mock<(...args: any[]) => boolean | Promise<boolean>>) =>
  string().test({
    exclusive: true,
    message: 'rejected',
    name: 'probe',
    test: initialValueTest(predicate),
  })

const accepts = (schema: AnySchema, value: unknown, initialValue: unknown) =>
  schema.validate(value, { context: { initialValue } }).then(
    () => true,
    () => false,
  )

describe('initialValueTest', () => {
  describe('the empty guard', () => {
    it.each([undefined, null, ''])('accepts %j without consulting the predicate', async (value) => {
      const predicate = rejectingSync()
      const test = initialValueTest(predicate)

      // No context is supplied: the guard must return before the context check, so a throw here would mean the order changed.
      // A partial `this` is all the guard reads; `TestContext` has no public constructor.
      expect(test.call({ options: {} } as unknown as TestContext, value)).toBe(true)
      expect(predicate).not.toHaveBeenCalled()
    })

    it('accepts an empty String object', () => {
      const predicate = rejectingSync()
      const test = initialValueTest(predicate)

      expect(test.call({ options: {} } as unknown as TestContext, new String(''))).toBe(true)
      expect(predicate).not.toHaveBeenCalled()
    })

    it('accepts a whitespace-only entry, which the trim transform makes empty', async () => {
      const predicate = rejectingSync()

      expect(await accepts(schemaFor(predicate), '   ', undefined)).toBe(true)
      expect(predicate).not.toHaveBeenCalled()
    })
  })

  describe('the context guard', () => {
    it('throws when the value is present and no context was supplied', async () => {
      const predicate = rejectingSync()

      await expect(schemaFor(predicate).validate('x')).rejects.toThrow(
        'yup context is required with the `initialValue` set.',
      )
      expect(predicate).not.toHaveBeenCalled()
    })
  })

  describe('the initialValue short-circuit', () => {
    it('short-circuits on the raw arm: a padded stored value that is unchanged', async () => {
      const predicate = rejectingSync()

      // value is 'ZZ' after the trim transform, originalValue is '  ZZ  ' and equals the initial only on the raw arm.
      expect(await accepts(schemaFor(predicate), '  ZZ  ', '  ZZ  ')).toBe(true)
      expect(predicate).not.toHaveBeenCalled()
    })

    it('short-circuits on the value arm: whitespace typed into an already-clean stored value', async () => {
      const predicate = rejectingSync()

      // originalValue is 'ZZ ' and differs from the initial; only the trimmed value equals it.
      expect(await accepts(schemaFor(predicate), 'ZZ ', 'ZZ')).toBe(true)
      expect(predicate).not.toHaveBeenCalled()
    })

    it('consults the predicate once the value differs from the initial on both arms', async () => {
      const predicate = rejectingSync()

      expect(await accepts(schemaFor(predicate), 'YY', '  ZZ  ')).toBe(false)
      expect(predicate).toHaveBeenCalledTimes(1)
    })

    it('consults the predicate when there is no initialValue', async () => {
      const predicate = rejectingSync()

      expect(await accepts(schemaFor(predicate), 'ZZ', undefined)).toBe(false)
      expect(predicate).toHaveBeenCalledTimes(1)
    })

    // The string factory casts a number to its string form, so `originalValue` is not a string and the raw arm must fall back to `value`.
    // Using `originalValue` as-is would match the number against itself; a loose comparison would match '5551234' against 5551234.
    it('compares strictly against a non-string original value', async () => {
      const predicate = rejectingSync()

      expect(await accepts(schemaFor(predicate), 5551234, 5551234)).toBe(false)
      expect(predicate).toHaveBeenCalledTimes(1)
    })

    // A defaulted undefined arrives as the default while `originalValue` stays undefined, which would equal an undefined initialValue.
    it('does not short-circuit a defaulted value against an undefined initialValue', async () => {
      const predicate = rejectingSync()
      const schema = string()
        .default('US')
        .test({
          exclusive: true,
          message: 'rejected',
          name: 'probe',
          test: initialValueTest(predicate),
        })

      expect(await accepts(schema, undefined, undefined)).toBe(false)
      expect(predicate).toHaveBeenCalledTimes(1)
    })
  })

  describe('the sibling arm', () => {
    type Predicate = Mock<(...args: any[]) => boolean | Promise<boolean>>

    // The field also declares `other` through `.dependsOn()` and `toggle` through `.when()`, neither of which the predicate names.
    const validateField = (
      predicate: Predicate,
      siblingKeys: string[] | undefined,
      parent: object,
      context: object,
    ) =>
      object({
        field: string()
          .dependsOn('other')
          .when('toggle', ([toggle], schema) => (toggle ? schema.required() : schema))
          .test({
            exclusive: true,
            message: 'rejected',
            name: 'probe',
            test: initialValueTest(predicate, siblingKeys),
          }),
      })
        .validate(parent, { context })
        .then(
          () => true,
          () => false,
        )

    it('short-circuits while the named sibling matches the loaded parent', async () => {
      const predicate = rejectingSync()

      expect(
        await validateField(
          predicate,
          ['country'],
          { country: 'US', field: 'ZZ' },
          { initialParent: { country: 'US', field: 'ZZ' }, initialValue: 'ZZ' },
        ),
      ).toBe(true)
      expect(predicate).not.toHaveBeenCalled()
    })

    it('consults the predicate once the named sibling differs from the loaded parent', async () => {
      const predicate = rejectingSync()

      expect(
        await validateField(
          predicate,
          ['country'],
          { country: 'CA', field: 'ZZ' },
          { initialParent: { country: 'US', field: 'ZZ' }, initialValue: 'ZZ' },
        ),
      ).toBe(false)
      expect(predicate).toHaveBeenCalledTimes(1)
    })

    it('consults the predicate when the context carries no initialParent but the parent holds the named sibling', async () => {
      const predicate = rejectingSync()

      expect(
        await validateField(
          predicate,
          ['country'],
          { country: 'US', field: 'ZZ' },
          { initialValue: 'ZZ' },
        ),
      ).toBe(false)
      expect(predicate).toHaveBeenCalledTimes(1)
    })

    it('ignores a change to a sibling the field declares but the predicate does not name', async () => {
      const predicate = rejectingSync()

      expect(
        await validateField(
          predicate,
          ['country'],
          { country: 'US', field: 'ZZ', other: 'b', toggle: true },
          {
            initialParent: { country: 'US', field: 'ZZ', other: 'a', toggle: false },
            initialValue: 'ZZ',
          },
        ),
      ).toBe(true)
      expect(predicate).not.toHaveBeenCalled()
    })

    it('short-circuits despite differing parents when the predicate names no siblings', async () => {
      const predicate = rejectingSync()

      expect(
        await validateField(
          predicate,
          undefined,
          { country: 'CA', field: 'ZZ' },
          { initialParent: { country: 'US', field: 'ZZ' }, initialValue: 'ZZ' },
        ),
      ).toBe(true)
      expect(predicate).not.toHaveBeenCalled()
    })
  })

  describe('the predicate', () => {
    it('receives the schema, the trimmed value, the parent and the context', async () => {
      const predicate = vi.fn(() => true)
      const context = { initialValue: 'other', marker: 1 }
      const parentSchema = object({ field: schemaFor(predicate) })

      await parentSchema.validate({ field: ' x ', sibling: 2 }, { context })

      expect(predicate).toHaveBeenCalledTimes(1)
      const [schema, value, parent, receivedContext] = predicate.mock.calls[0] as unknown[]
      expect(schema).toHaveProperty('type', 'string')
      expect(value).toBe('x')
      expect(parent).toMatchObject({ field: 'x', sibling: 2 })
      expect(receivedContext).toBe(context)
    })

    it('keeps a sync predicate synchronous', () => {
      const context = { initialValue: undefined }
      const schema = schemaFor(rejectingSync())

      expect(() => schema.validateSync('x', { context })).toThrow('rejected')
      expect(schemaFor(vi.fn(() => true)).isValidSync('x', { context })).toBe(true)
    })

    it('passes an async predicate result through as a promise', async () => {
      const context = { initialValue: undefined }

      await expect(schemaFor(rejectingAsync()).validate('x', { context })).rejects.toThrow(
        'rejected',
      )
      await expect(schemaFor(vi.fn(async () => true)).validate('x', { context })).resolves.toBe('x')
    })
  })
})
