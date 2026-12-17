import { FORM_ERROR } from 'final-form'
import { describe, expect, it } from 'vitest'
import { resolveRowSubmitErrors, resolveSubmitErrors } from './resolveSubmitErrors.ts'

const formWith = (registeredFields: string[]) => ({
  getRegisteredFields: () => registeredFields,
})

describe('resolveSubmitErrors', () => {
  it('binds a fieldErrors entry whose key matches a registered field', () => {
    const result = resolveSubmitErrors(
      { error: '"email" must be a valid email', fieldErrors: { email: 'must be a valid email' } },
      formWith(['email', 'firstName']),
    )
    expect(result).toEqual({ email: 'must be a valid email' })
  })

  it('falls back to FORM_ERROR, with the field name intact, when the key matches no registered field', () => {
    const result = resolveSubmitErrors(
      {
        error: '"new_label" is too long (maximum 255 characters)',
        fieldErrors: { new_label: 'is too long (maximum 255 characters)' },
      },
      formWith(['itemId', 'newLabel']),
    )
    expect(result).toEqual({
      [FORM_ERROR]: '"new_label" is too long (maximum 255 characters)',
    })
  })

  it('binds every matched key and falls back for the rest when a response mixes both', () => {
    const result = resolveSubmitErrors(
      {
        error: '"email" must be a valid email, "new_label" is too long',
        fieldErrors: {
          email: 'must be a valid email',
          new_label: 'is too long',
        },
      },
      formWith(['email', 'itemId', 'newLabel']),
    )
    expect(result).toEqual({
      email: 'must be a valid email',
      [FORM_ERROR]: '"email" must be a valid email, "new_label" is too long',
    })
  })

  it('falls back to FORM_ERROR when there is no field attribution at all', () => {
    const result = resolveSubmitErrors(
      { error: 'Something went wrong', fieldErrors: undefined },
      formWith(['email']),
    )
    expect(result).toEqual({ [FORM_ERROR]: 'Something went wrong' })
  })

  it('binds a registered nested path as a nested error, which flat `rows[1].owner` keys never reach', () => {
    const result = resolveSubmitErrors(
      { error: 'bad', fieldErrors: { 'rows[1].owner': 'is not allowed' } },
      formWith(['rows[0].owner', 'rows[1].owner']),
    )
    expect(result).toEqual({ rows: [undefined, { owner: 'is not allowed' }] })
  })

  it('binds sibling nested paths side by side, even where one index is a prefix of another', () => {
    const result = resolveSubmitErrors(
      {
        error: 'bad',
        fieldErrors: { 'rows[1].owner': 'first', 'rows[10].owner': 'second' },
      },
      formWith(['rows[1].owner', 'rows[10].owner']),
    )
    expect(result).toEqual({
      rows: [undefined, { owner: 'first' }, ...Array(8).fill(undefined), { owner: 'second' }],
    })
  })

  describe('when a name sits above or below a name already bound', () => {
    const registered = ['rows', 'rows[0].owner']

    // Entry order decides which name binds first; an object literal's keys would be re-sorted by the formatter, so the order is built from entries.
    const failure = (...entries: [string, string][]) => ({
      error: 'bad',
      fieldErrors: Object.fromEntries(entries),
    })
    const outer: [string, string] = ['rows', 'too many']
    const nested: [string, string] = ['rows[0].owner', 'is not allowed']

    it('keeps the outer message and sends the nested one to the banner, without throwing', () => {
      const result = resolveSubmitErrors(failure(outer, nested), formWith(registered))
      expect(result).toEqual({ rows: 'too many', [FORM_ERROR]: 'bad' })
    })

    it('keeps the nested message and sends the outer one to the banner, without losing the nested one', () => {
      const result = resolveSubmitErrors(failure(nested, outer), formWith(registered))
      expect(result).toEqual({
        rows: [{ owner: 'is not allowed' }],
        [FORM_ERROR]: 'bad',
      })
    })
  })
})

describe('resolveRowSubmitErrors', () => {
  const rows = ['rows[0].owner', 'rows[1].owner', 'rows[1].amount']

  it('binds the row error to that row’s own field', () => {
    const result = resolveRowSubmitErrors(
      {
        error: 'Row 2 refused',
        rowError: { field: 'owner', message: 'is not allowed', rowIndex: 1 },
      },
      formWith(rows),
      'rows',
    )
    expect(result).toEqual({ rows: [undefined, { owner: 'is not allowed' }] })
  })

  it('never binds a row-scoped field to a same-named top-level field', () => {
    const result = resolveRowSubmitErrors(
      {
        error: 'Row 1 refused',
        rowError: { field: 'amount', message: 'must be positive', rowIndex: 0 },
      },
      formWith(['amount', 'rows[1].amount']),
      'rows',
    )
    expect(result).toEqual({ [FORM_ERROR]: 'Row 1 refused' })
  })

  it('falls back to FORM_ERROR for a row refusal that names no field', () => {
    const result = resolveRowSubmitErrors(
      {
        error: 'Row 2: contact has no email',
        rowError: { message: 'Row 2: contact has no email', rowIndex: 1 },
      },
      formWith(rows),
      'rows',
    )
    expect(result).toEqual({ [FORM_ERROR]: 'Row 2: contact has no email' })
  })

  it('falls back to FORM_ERROR when the row has no such registered input', () => {
    const result = resolveRowSubmitErrors(
      { error: 'refused', rowError: { field: 'from', message: 'bad', rowIndex: 1 } },
      formWith(rows),
      'rows',
    )
    expect(result).toEqual({ [FORM_ERROR]: 'refused' })
  })

  it('binds the failure’s other field errors beside the row’s own', () => {
    const result = resolveRowSubmitErrors(
      {
        error: 'refused',
        fieldErrors: { note: 'is too long' },
        rowError: { field: 'owner', message: 'is not allowed', rowIndex: 1 },
      },
      formWith([...rows, 'note']),
      'rows',
    )
    expect(result).toEqual({
      note: 'is too long',
      rows: [undefined, { owner: 'is not allowed' }],
    })
  })

  it('binds the failure’s field errors when the row error names no field', () => {
    const result = resolveRowSubmitErrors(
      {
        error: 'refused',
        fieldErrors: { note: 'is too long' },
        rowError: { message: 'Row 2 refused', rowIndex: 1 },
      },
      formWith([...rows, 'note']),
      'rows',
    )
    expect(result).toEqual({ note: 'is too long' })
  })

  it('sends a field error this form does not render to the banner beside the row’s own', () => {
    const result = resolveRowSubmitErrors(
      {
        error: 'refused',
        fieldErrors: { new_label: 'is too long' },
        rowError: { field: 'owner', message: 'is not allowed', rowIndex: 1 },
      },
      formWith(rows),
      'rows',
    )
    expect(result).toEqual({
      [FORM_ERROR]: 'refused',
      rows: [undefined, { owner: 'is not allowed' }],
    })
  })

  it('resolves a failure with no row exactly as resolveSubmitErrors does', () => {
    const failure = { error: 'bad', fieldErrors: { note: 'is too long' } }
    expect(resolveRowSubmitErrors(failure, formWith(['note']), 'rows')).toEqual(
      resolveSubmitErrors(failure, formWith(['note'])),
    )
  })
})
