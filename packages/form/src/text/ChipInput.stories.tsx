import { Chromatic } from '@alienfast/ui/test/Chromatic'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { Form } from '../Form.tsx'
import { setValue } from '../mutators.ts'
import { ChipInput } from './ChipInput.tsx'

const meta: Meta<typeof ChipInput> = {
  args: { label: 'chippy chip chips will go here', name: 'foo' },
  component: ChipInput,
  decorators: [
    (Story) => (
      <Form mutators={{ setValue }}>
        <Story />
      </Form>
    ),
  ],
  parameters: Chromatic.xs,
  title: 'form/text/ChipInput',
}
export default meta
type Story = StoryObj<typeof ChipInput>

export const Baseline: Story = { name: 'baseline' }

export const DelimiterEnter: Story = { args: { delimiter: 'Enter' }, name: 'delimiter/enter' }

export const AllowDuplicates: Story = { args: { allowDuplicates: true }, name: 'allowDuplicates' }
