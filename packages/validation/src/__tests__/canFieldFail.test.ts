import { describe, expect, it } from 'vitest'

import { type FieldSchema, Validators } from '../base/Validators.ts'
import { array, boolean, lazy, number, string } from '../base/yup.ts'

describe('Validators.canFieldFail', () => {
  it.each([
    ['an unruled boolean', boolean()],
    ['a boolean with a default', boolean().default(false)],
    ['a nullable boolean', boolean().nullable()],
    ['an array whose only rule is on its elements', array().of(number().required()).default([])],
  ])('is false for %s', (_name, schema) => {
    expect(Validators.canFieldFail(schema)).toBe(false)
  })

  it.each([
    ['a required boolean', boolean().required()],
    ['a boolean that must be true', boolean().oneOf([true], 'required').required()],
    ['an optional boolean that must be true when present', boolean().oneOf([true])],
    ['a boolean with a rejected value', boolean().notOneOf([true])],
    ['an array with a minimum', array().of(number().required()).min(1)],
    ['a string with a test of its own', string().min(2)],
  ])('is true for %s', (_name, schema) => {
    expect(Validators.canFieldFail(schema)).toBe(true)
  })

  it('is true for a lazy schema, whose description carries no rules to read', () => {
    const schema = lazy(() => boolean()) as unknown as FieldSchema
    expect(Validators.canFieldFail(schema)).toBe(true)
  })
})
