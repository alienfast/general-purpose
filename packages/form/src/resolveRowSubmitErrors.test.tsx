// @vitest-environment jsdom
/**
 * Mounts a real final-form: the unit cases beside `resolveSubmitErrors` pin the shape it returns, this pins that the shape is the one final-form binds. A flat
 * `rows[1].owner` key binds to no field, sets no `submitError` and leaves the failure invisible.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { FormApi, SubmissionErrors } from 'final-form'
import { Field, Form } from 'react-final-form'
import { afterEach, describe, expect, it } from 'vitest'

import { type FieldAttributedFailure, resolveRowSubmitErrors } from './resolveSubmitErrors.ts'

afterEach(cleanup)

const FieldWithError = ({ name }: { name: string }) => (
  <Field name={name}>
    {({ input, meta }) => (
      <div>
        <input {...input} aria-label={name} />
        <span data-testid={`error:${name}`}>{meta.submitError ?? ''}</span>
      </div>
    )}
  </Field>
)

type Values = Record<string, unknown>

const mount = (onSubmit: (values: Values, form: FormApi<Values>) => SubmissionErrors) =>
  render(
    <Form<Values>
      initialValues={{ amount: '', rows: [{ owner: 'a' }, { owner: 'b' }] }}
      onSubmit={onSubmit}
      render={({ handleSubmit }) => (
        <form id="subject" onSubmit={handleSubmit}>
          <FieldWithError name="rows[0].owner" />
          <FieldWithError name="rows[1].owner" />
          <FieldWithError name="amount" />
        </form>
      )}
    />,
  )

const submit = async () => {
  const form = document.getElementById('subject')
  if (!form) throw new Error('no form with id subject')
  await act(async () => {
    fireEvent.submit(form)
  })
}

const errorAt = (name: string) => screen.getByTestId(`error:${name}`).textContent

const rowFailure = (rowError: NonNullable<FieldAttributedFailure['rowError']>) => ({
  error: 'The save was refused',
  rowError,
})

describe('resolveRowSubmitErrors against a mounted form', () => {
  it('shows the message on the refused row’s own field and on no other', async () => {
    mount((_values, form) =>
      resolveRowSubmitErrors(
        rowFailure({ field: 'owner', message: 'is not allowed', rowIndex: 1 }),
        form,
        'rows',
      ),
    )

    await submit()

    expect(errorAt('rows[1].owner')).toBe('is not allowed')
    expect(errorAt('rows[0].owner')).toBe('')
    expect(errorAt('amount')).toBe('')
  })

  it('shows a row-scoped field on no top-level field of the same name', async () => {
    mount((_values, form) =>
      resolveRowSubmitErrors(
        rowFailure({ field: 'amount', message: 'must be positive', rowIndex: 0 }),
        form,
        'rows',
      ),
    )

    await submit()

    expect(errorAt('amount')).toBe('')
  })

  it('leaves a flat path key unbound, the failure this helper exists to prevent', async () => {
    mount(() => ({ 'rows[1].owner': 'is not allowed' }))

    await submit()

    expect(errorAt('rows[1].owner')).toBe('')
  })
})
