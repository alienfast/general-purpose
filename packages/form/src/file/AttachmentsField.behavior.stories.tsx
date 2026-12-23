/**
 * Assertion tests for AttachmentsField, no Chromatic snapshots; visual states live in AttachmentsField.stories.tsx. Each play reads the form's own value back
 * through `FormValueProbe`, since the field's claim is what it writes to form state, not what it draws.
 */

import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { array, mixed, object } from '@alienfast/validation/base'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { expectFieldAccepted, expectFieldMessage } from '../test/expectFieldMessage.ts'
import { att, dropFiles, fileInput, pdf } from './Attachments.stories.shared.tsx'
import {
  AttachmentsFieldSingleStory,
  type AttachmentsFieldStory,
  attachmentsFieldMeta,
} from './AttachmentsField.stories.shared.tsx'

const meta = {
  ...attachmentsFieldMeta,
  parameters: { ...attachmentsFieldMeta.parameters, ...Chromatic.behavior },
  title: 'form/file/AttachmentsField',
} satisfies Meta<typeof AttachmentsFieldStory>

export default meta
type Story = StoryObj<typeof meta>

const probe = (canvasElement: HTMLElement) => within(canvasElement).getByTestId('form-value')

/** The form's value for the field, as the names it holds in order. */
const expectValue = (canvasElement: HTMLElement, value: string) =>
  waitFor(() => expect(probe(canvasElement).textContent).toBe(value))

const expectPristine = (canvasElement: HTMLElement, pristine: boolean) =>
  waitFor(() => expect(probe(canvasElement)).toHaveAttribute('data-pristine', String(pristine)))

const dropzoneRoot = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('button', { name: /drag and drop|drop signed forms/i })

const requireDocumentsSchema = object({ documents: array().min(1, 'required') })

/** Multi mode writes the array: a drop appends, and a Delete removes exactly its row. */
export const MultipleAddsAndDeletes: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)
    await expectValue(canvasElement, 'report.pdf,agreement.docx')

    await step('a drop appends a File', async () => {
      dropFiles(canvasElement, pdf('c.pdf'), pdf('d.pdf'))
      await expectValue(canvasElement, 'report.pdf,agreement.docx,c.pdf,d.pdf')
      await expectPristine(canvasElement, false)
    })

    await step('Delete removes its own row', async () => {
      const row = canvas.getByText('agreement.docx').closest('li')
      if (row === null) throw new Error('expected the agreement.docx row')
      await userEvent.click(within(row).getByRole('button', { name: 'Delete' }))
      await expectValue(canvasElement, 'report.pdf,c.pdf,d.pdf')
    })
  },
}

/** Putting the value back to the initial members reads pristine: an array is compared by its members, not its identity. */
export const AddThenDeleteReadsPristine: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expectPristine(canvasElement, true)

    dropFiles(canvasElement, pdf('c.pdf'))
    await expectPristine(canvasElement, false)

    const row = canvas.getByText('c.pdf').closest('li')
    if (row === null) throw new Error('expected the c.pdf row')
    await userEvent.click(within(row).getByRole('button', { name: 'Delete' }))
    await expectValue(canvasElement, 'report.pdf,agreement.docx')
    await expectPristine(canvasElement, true)

    // Same length, one member swapped: a change, not the initial list.
    const agreement = canvas.getByText('agreement.docx').closest('li')
    if (agreement === null) throw new Error('expected the agreement.docx row')
    await userEvent.click(within(agreement).getByRole('button', { name: 'Delete' }))
    dropFiles(canvasElement, pdf('c.pdf'))
    await expectValue(canvasElement, 'report.pdf,c.pdf')
    await expectPristine(canvasElement, false)
  },
}

/** A field the model never set starts `undefined`; emptied again it holds `[]`, the same nothing, so it reads pristine. */
export const AddThenDeleteFromNoValueReadsPristine: Story = {
  args: { documents: undefined },
  play: async ({ canvasElement }) => {
    await expectValue(canvasElement, 'undefined')
    dropFiles(canvasElement, pdf('c.pdf'))
    await expectPristine(canvasElement, false)
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Delete' }))
    await expectValue(canvasElement, '[]')
    await expectPristine(canvasElement, true)
  },
}

/** A single field with nothing yet: a drop sets the file, the next one replaces it, and Delete leaves `null`, the value that clears it on submit. */
export const SingleAddsReplacesAndDeletes: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)
    await expectValue(canvasElement, 'undefined')

    await step('add', async () => {
      dropFiles(canvasElement, pdf('one.pdf'))
      await expectValue(canvasElement, 'one.pdf')
    })

    await step('a second drop replaces the file', async () => {
      dropFiles(canvasElement, pdf('two.pdf'))
      await expectValue(canvasElement, 'two.pdf')
      expect(canvas.queryByText('one.pdf')).not.toBeInTheDocument()
    })

    await step('delete writes null', async () => {
      await userEvent.click(canvas.getByRole('button', { name: 'Delete' }))
      await expectValue(canvasElement, 'null')
      await expectPristine(canvasElement, false)
    })
  },
  render: () => <AttachmentsFieldSingleStory withAfter />,
}

/** Deleting the file a form was loaded with is a change: the value is `null`, not the `undefined` of a field that never held one. */
export const SingleDeletingPersistedWritesNull: Story = {
  play: async ({ canvasElement }) => {
    await expectValue(canvasElement, 'report.pdf')
    await expectPristine(canvasElement, true)
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Delete' }))
    await expectValue(canvasElement, 'null')
    await expectPristine(canvasElement, false)
  },
  render: () => <AttachmentsFieldSingleStory document={att(1, 'report.pdf')} />,
}

/**
 * The yup rule reaches the field: a schema error shows under it once focus leaves the whole field, in the helper line the dropzone points at, and goes
 * when a file satisfies the rule.
 */
export const SchemaRuleShowsUnderField: Story = {
  args: { documents: [], schema: requireDocumentsSchema, withAfter: true },
  play: async ({ canvasElement }) => {
    const root = dropzoneRoot(canvasElement)
    await expect(root).not.toHaveAccessibleDescription(/required/i)

    root.focus()
    await userEvent.tab()
    await expectFieldMessage(root, /required/i)

    dropFiles(canvasElement, pdf('c.pdf'))
    await expectFieldAccepted(root, /required/i)
    // `min(1)` can fail without `.required()`, and only the latter earns the marker.
    await expect(
      within(canvasElement).getByRole('group').querySelector('.MuiFormLabel-asterisk'),
    ).toBeNull()
  },
}

/** Focus moving between the rows and the dropzone stays inside the field: the field is visited on entry and touched only when focus leaves it. */
export const FocusLeavingTheFieldTouchesIt: Story = {
  args: { withAfter: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const deletes = canvas.getAllByRole('button', { name: 'Delete' })
    const last = deletes[deletes.length - 1]
    await expect(probe(canvasElement)).toHaveAttribute('data-visited', 'false')

    last.focus()
    await waitFor(() => expect(probe(canvasElement)).toHaveAttribute('data-visited', 'true'))

    await userEvent.tab()
    await waitFor(() => expect(dropzoneRoot(canvasElement)).toHaveFocus())
    await expect(probe(canvasElement)).toHaveAttribute('data-touched', 'false')

    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'After' })).toHaveFocus()
    await waitFor(() => expect(probe(canvasElement)).toHaveAttribute('data-touched', 'true'))
  },
}

/** Label, hint and dropzone prompt come from the field name against the form's `t`, and the schema's required rule marks the label. */
export const TextResolvesFromTheFieldName: Story = {
  args: { documents: [], schema: object({ documents: array().min(1, 'required').required() }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const group = canvas.getByRole('group', { name: /^Documents/ })
    await expect(group).toHaveTextContent('Attach every signed form')
    await expect(group.querySelector('.MuiFormLabel-asterisk')).not.toBeNull()
    await expect(
      within(dropzoneRoot(canvasElement)).getByText('Drop signed forms here'),
    ).toBeInTheDocument()
    await expect(dropzoneRoot(canvasElement)).toHaveAccessibleDescription(
      'Attach every signed form',
    )
    await expect(fileInput(canvasElement)).toHaveAccessibleName('Upload files')
  },
}

/** A form that asks its fields for placeholder labels still labels this one: the group needs its name, and the dropzone keeps its own prompt. */
export const TextResolvesUnderPlaceholderLabels: Story = {
  args: { documents: [], labels: 'placeholder' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('group', { name: /^Documents/ })).toBeInTheDocument()
    await expect(
      within(dropzoneRoot(canvasElement)).getByText('Drop signed forms here'),
    ).toBeInTheDocument()
  },
}

/** A single field takes the rule `mixed().required()` the same way: its message shows under the field after focus leaves it. */
export const SingleSchemaRuleShowsUnderField: Story = {
  play: async ({ canvasElement }) => {
    const root = dropzoneRoot(canvasElement)
    root.focus()
    await userEvent.tab()
    await expectFieldMessage(root, /required/i)
  },
  render: () => (
    <AttachmentsFieldSingleStory schema={object({ document: mixed().required() })} withAfter />
  ),
}
