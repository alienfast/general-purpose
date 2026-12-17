import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { object, string } from '@alienfast/validation/base'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useTranslation } from 'react-i18next'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { Form } from '../Form.tsx'
import { Text } from './Text.tsx'

const meta: Meta<typeof Text> = {
  args: { autoFocus: true, name: 'foo' },
  component: Text,
  parameters: Chromatic.xs,
  title: 'form/text/Text',
}
export default meta
type Story = StoryObj<typeof Text>

export const Baseline: Story = {
  args: {},
  decorators: [
    (Story) => (
      <Form>
        <Story />
      </Form>
    ),
  ],
}

export const Prefilled: Story = {
  args: {},
  decorators: [
    (Story) => (
      <Form model={{ foo: `This is foo's ` }}>
        <Story />
      </Form>
    ),
  ],
}

export const Disabled: Story = {
  args: { disabled: true },
  decorators: [
    (Story) => (
      <Form>
        <Story />
      </Form>
    ),
  ],
}

export const LabelSimple: Story = {
  args: { label: 'baz' },
  decorators: [
    (Story) => (
      <Form>
        <Story />
      </Form>
    ),
  ],
}

// No label/hint props at all — both derive from `name` against the Form's namespace (test.form.text.*).
export const NameDerivedI18N: Story = {
  args: { name: 'form.text' },
  decorators: [
    (Story) => {
      const { t } = useTranslation('test')
      return (
        <Form t={t}>
          <Story />
        </Form>
      )
    },
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByLabelText('i18n namespaced label works')).toBeInTheDocument()
    })
    expect(canvas.getByText('i18n hint works')).toBeInTheDocument()
  },
}

// A flat key resolves too — nesting is only needed to add a hint. The lookup runs through `fallbackNS`, so a field
// named after a `common` key inherits that label with no key in its own namespace.
export const NameDerivedFlatCommonKey: Story = {
  args: { name: 'notes' },
  decorators: [
    (Story) => {
      const { t } = useTranslation('test')
      return (
        <Form t={t}>
          <Story />
        </Form>
      )
    },
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByLabelText('Notes')).toBeInTheDocument()
    })
  },
}

// placeholder derives from `<name>.placeholder`. (Not via `labels="placeholder"`, which merely re-renders the *label* as the placeholder and would mask
// this.)
export const NameDerivedPlaceholder: Story = {
  args: { name: 'form.text' },
  decorators: [
    (Story) => {
      const { t } = useTranslation('test')
      return (
        <Form t={t}>
          <Story />
        </Form>
      )
    },
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByRole('textbox')).toHaveAttribute('placeholder', 'i18n placeholder works')
    })
  },
}

export const Inline: Story = {
  args: { inline: true },
  decorators: [
    (Story) => (
      <Form>
        <Story />
      </Form>
    ),
  ],
}

export const HintSimple: Story = {
  args: { hint: 'manual hint' },
  decorators: [
    (Story) => (
      <Form>
        <Story />
      </Form>
    ),
  ],
}

export const Required: Story = {
  args: { label: 'LabelName' },
  decorators: [
    (Story) => (
      <Form model={{}} schema={object().shape({ foo: string().required() })}>
        <Story />
      </Form>
    ),
  ],
}

export const ValidationError: Story = {
  args: { label: 'LabelName' },
  decorators: [
    (Story) => {
      return (
        <Form
          model={{}}
          schema={object().shape({
            email: string().email(),
            foo: string().required(),
          })}
        >
          <Story />
        </Form>
      )
    },
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const input = await canvas.findByRole('textbox', { name: 'LabelName' })

    // Click on the field
    await userEvent.click(input)

    // Click off the field (blur) by pressing Tab
    await userEvent.tab()

    // Verify the required validation error appears
    await waitFor(() => {
      expect(canvas.getByText(/required/i)).toBeVisible()
    })
  },
}

export const RequiredValidationOptional: Story = {
  args: { label: 'LabelName' },
  decorators: [
    (Story) => {
      return (
        <Form
          model={{}}
          schema={object().shape({
            email: string().email(),
            foo: string().email().nullable(),
          })}
        >
          <Story />
        </Form>
      )
    },
  ],
}

export const Placeholder: Story = {
  args: { placeholder: 'manual placeholder' },
  decorators: [
    (Story) => (
      <Form>
        <Story />
      </Form>
    ),
  ],
}

// margin

export const MarginDense: Story = {
  args: { margin: 'dense' },
  decorators: [
    (Story) => (
      <Form>
        <Story />
      </Form>
    ),
  ],
}

export const MarginNone: Story = {
  args: { margin: 'none' },
  decorators: [
    (Story) => (
      <Form>
        <Story />
      </Form>
    ),
  ],
}

export const MarginNormal: Story = {
  args: { margin: 'normal' },
  decorators: [
    (Story) => (
      <Form>
        <Story />
      </Form>
    ),
  ],
}
