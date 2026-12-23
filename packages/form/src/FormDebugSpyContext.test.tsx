// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { Form } from './Form.tsx'
import { FormDebugSpyContext } from './FormDebugSpyContext.ts'

// Stands in for a host without the optional addon.
vi.mock('@alienfast/storybook-addon-form', () => {
  throw new Error('Form reached the optional Storybook addon')
})

const Spy = ({ id }: { id?: string }) => <output>{id}</output>

describe('FormDebugSpyContext', () => {
  it('renders the provided spy inside the form, with the form id', () => {
    render(
      <FormDebugSpyContext value={Spy}>
        <Form id="order" onSubmit={() => {}}>
          {null}
        </Form>
      </FormDebugSpyContext>,
    )

    expect(screen.getByRole('status').textContent).toBe('order')
    expect(screen.getByRole('status').closest('form')?.id).toBe('order')
  })

  it('renders no spy without a provider', () => {
    const { container } = render(
      <Form id="order" onSubmit={() => {}}>
        {null}
      </Form>,
    )

    expect(container.querySelector('form')?.childElementCount).toBe(0)
  })
})
