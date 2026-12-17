import { Caption } from '@alienfast/ui/typo'
import { object, string } from '@alienfast/validation/base'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { FormSpy } from 'react-final-form'
import { useTranslation } from 'react-i18next'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Form } from '../Form.tsx'
import {
  type DatePickerStory,
  datePickerMeta,
  type StoryProps,
} from './DatePicker.stories.shared.tsx'
import { DatePicker } from './index.ts'

const meta = {
  ...datePickerMeta,
  title: 'form/date/DatePicker',
} satisfies Meta<typeof DatePickerStory>

export default meta
type Story = StoryObj<typeof meta>

export const Prefilled: Story = {
  args: {
    model: '01-01-2017',
  },
}

export const NullValue: Story = {
  args: {
    model: null,
  },
}

const dateSchema = object({
  date: string().required().min(10, 'invalidDate'),
})

function ValidationStory({ model, ...props }: StoryProps) {
  const { t } = useTranslation('common')
  return (
    <Form model={{ [props.name]: model }} schema={dateSchema} t={t}>
      <DatePicker {...props} />
      <FormSpy subscription={{ values: true }}>
        {({ values }) => (
          <Caption id="date-value">Value: {JSON.stringify(values?.[props.name])}</Caption>
        )}
      </FormSpy>
    </Form>
  )
}

export const ValidationError: Story = {
  args: {
    model: null,
    name: 'date',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Find and click the month spinbutton (MUI X DatePicker structure)
    const monthInput = await canvas.findByRole('spinbutton', { name: 'Month' })
    await userEvent.click(monthInput)

    // Tab off to trigger blur/validation
    await userEvent.tab()

    // Verify the required validation error appears
    await waitFor(() => {
      expect(canvas.getByText(/required/i)).toBeVisible()
    })
  },
  render: ValidationStory,
}
