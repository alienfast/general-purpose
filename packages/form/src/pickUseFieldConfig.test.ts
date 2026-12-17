import { describe, expect, it, vi } from 'vitest'
import { type FieldEntryCheck, pickUseFieldConfig } from './pickUseFieldConfig.ts'

const ENTRY_ERROR = 'entry error'
const SCHEMA_ERROR = 'schema error'
const CALLER_ERROR = 'caller error'

const entryCheck = (error: string | undefined, calls: string[] = []): FieldEntryCheck => ({
  beforeSubmit: () => {
    calls.push('entry beforeSubmit')
  },
  error: () => error,
})

const schemaValidation = (calls: string[] = []) => ({
  canFail: true,
  required: false,
  validate: () => {
    calls.push('schema validate')
    return SCHEMA_ERROR
  },
})

const validate = (config: ReturnType<typeof pickUseFieldConfig>) =>
  config.validate?.(null, {}, undefined)

describe('pickUseFieldConfig — entry check composition', () => {
  it('reports the entry error ahead of both the schema and a caller validate, without running either', () => {
    const calls: string[] = []
    const callerValidate = vi.fn(() => CALLER_ERROR)
    const schema = schemaValidation(calls)

    const withSchema = pickUseFieldConfig({}, schema, entryCheck(ENTRY_ERROR))
    const withCaller = pickUseFieldConfig(
      { validate: callerValidate },
      schema,
      entryCheck(ENTRY_ERROR),
    )

    expect(validate(withSchema)).toBe(ENTRY_ERROR)
    expect(validate(withCaller)).toBe(ENTRY_ERROR)
    expect(callerValidate).not.toHaveBeenCalled()
    expect(calls).toEqual([])
  })

  it('falls through to the schema, or to a caller validate that replaces it, when the entry is acceptable', () => {
    const callerValidate = vi.fn(() => CALLER_ERROR)

    const withSchema = pickUseFieldConfig({}, schemaValidation(), entryCheck(undefined))
    const withCaller = pickUseFieldConfig(
      { validate: callerValidate },
      schemaValidation(),
      entryCheck(undefined),
    )

    expect(validate(withSchema)).toBe(SCHEMA_ERROR)
    expect(validate(withCaller)).toBe(CALLER_ERROR)
  })

  it('reports the entry error even when nothing else validates the field', () => {
    const config = pickUseFieldConfig({}, undefined, entryCheck(ENTRY_ERROR))

    expect(validate(config)).toBe(ENTRY_ERROR)
  })

  it('runs the entry beforeSubmit first and returns the caller beforeSubmit result', () => {
    const calls: string[] = []
    const callerBeforeSubmit = vi.fn((): false => {
      calls.push('caller beforeSubmit')
      return false
    })

    const config = pickUseFieldConfig(
      { beforeSubmit: callerBeforeSubmit },
      undefined,
      entryCheck(undefined, calls),
    )

    expect(config.beforeSubmit?.()).toBe(false)
    expect(calls).toEqual(['entry beforeSubmit', 'caller beforeSubmit'])
  })

  it('still runs the entry beforeSubmit when the caller has none', () => {
    const calls: string[] = []

    const config = pickUseFieldConfig({}, undefined, entryCheck(undefined, calls))

    expect(config.beforeSubmit?.()).toBeUndefined()
    expect(calls).toEqual(['entry beforeSubmit'])
  })

  it('changes nothing for a field with no entry check', () => {
    const callerBeforeSubmit = vi.fn((): false => false)
    const schema = schemaValidation()

    const config = pickUseFieldConfig({ beforeSubmit: callerBeforeSubmit }, schema)

    expect(config.beforeSubmit).toBe(callerBeforeSubmit)
    expect(config.validate).toBe(schema.validate)
  })
})
