import type { Meta, StoryObj } from '@storybook/nextjs-vite'

import { Form } from '../Form.tsx'
import { phoneMeta, schema } from './Phone.stories.shared.tsx'
import type { Phone } from './Phone.tsx'

const meta = {
  ...phoneMeta,
  title: 'form/phone/Phone',
} satisfies Meta<typeof Phone>
export default meta
type Story = StoryObj<typeof Phone>

export const Baseline: Story = {
  args: {},
  decorators: [
    (Story) => (
      <Form model={{}} schema={schema}>
        <Story />
      </Form>
    ),
  ],
}

export const Prefilled: Story = {
  args: {},
  decorators: [
    (Story) => (
      <Form model={{ phone: '+12125550123' }} schema={schema}>
        <Story />
      </Form>
    ),
  ],
}

export const Ext: Story = {
  args: { ext: true },
  decorators: [
    (Story) => (
      <Form model={{}} schema={schema}>
        <Story />
      </Form>
    ),
  ],
}

export const ExtPrefilled: Story = {
  args: { ext: true },
  decorators: [
    (Story) => (
      <Form model={{ phone: '+12125550123;123' }} schema={schema}>
        <Story />
      </Form>
    ),
  ],
}

export const RequiredValidation: Story = {
  args: { name: 'phoneRequired' },
  decorators: [
    (Story) => (
      <Form model={{}} schema={schema}>
        <Story />
      </Form>
    ),
  ],
}
