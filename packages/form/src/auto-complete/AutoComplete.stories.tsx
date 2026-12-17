import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import { object, string } from '@alienfast/validation/base'
import { Button, Dialog, DialogContent, Stack } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, screen, userEvent, waitFor, within } from 'storybook/test'

import { Form } from '../Form.tsx'
import {
  autoCompleteMeta,
  colorSchema,
  FieldPopulateForm,
  FormValue,
} from './AutoComplete.stories.shared.tsx'
import { AutoComplete, type Suggestion } from './index.ts'

const meta = {
  ...autoCompleteMeta,
  title: 'form/AutoComplete/AutoComplete',
} satisfies Meta<typeof AutoComplete<Suggestion>>
export default meta
type Story = StoryObj<typeof AutoComplete>

const requiredColorSchema = object().shape({
  color: string().required(),
})

/**
 * A required field must be able to render its error — final-form's `touched` (which gates whether an error
 * displays at all) is only set on blur, so the field must forward blur through to final-form.
 */
export const RequiredFieldShowsErrorOnBlur: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = await canvas.findByRole('combobox')

    await userEvent.click(input)
    // Clicking opens the suggestion popup; close it before tabbing away, or the still-open popup swallows the
    // Tab key without moving focus (and so without ever blurring the field).
    await userEvent.keyboard('{Escape}', stopWhenDetached(input))
    await userEvent.tab()

    await waitFor(() => expect(canvas.getByText(/is required/i)).toBeVisible())
    await expect(input).toHaveAttribute('aria-invalid', 'true')
  },
  render: (args) => (
    <Form schema={requiredColorSchema}>
      <Stack spacing={1}>
        <FormValue />
        <AutoComplete {...args} />
      </Stack>
    </Form>
  ),
}

export const Empty: Story = {
  render: (args) => (
    <Form schema={colorSchema}>
      <Stack spacing={1}>
        <FormValue />
        <AutoComplete {...args} />
      </Stack>
    </Form>
  ),
}

export const Prefilled: Story = {
  render: (args) => (
    <Form schema={colorSchema} model={{ color: 'green' }}>
      <Stack spacing={1}>
        <FormValue />
        <AutoComplete {...args} />
      </Stack>
    </Form>
  ),
}

export const PrefilledInDialog: Story = {
  parameters: { chromatic: { delay: 500 } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Open the dialog
    const button = await canvas.findByRole('button', { name: 'Open dialog' })
    await userEvent.click(button)

    // Wait for dialog and find the input
    const input = await screen.findByRole('combobox', { name: 'Color' })
    await expect(input).toHaveValue('Green')
  },
  render: (args) => {
    const [open, setOpen] = useState(false)
    return (
      <>
        <Button onClick={() => setOpen(true)}>Open dialog</Button>
        <Dialog fullWidth open={open} onClose={() => setOpen(false)}>
          <DialogContent>
            <Form schema={colorSchema} model={{ color: 'green' }}>
              <AutoComplete {...args} />
            </Form>
          </DialogContent>
        </Dialog>
      </>
    )
  },
}

export const FieldPopulate: Story = {
  render: () => <FieldPopulateForm />,
}
