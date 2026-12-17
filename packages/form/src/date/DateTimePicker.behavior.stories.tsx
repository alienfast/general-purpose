/**
 * Assertion tests for DateTimePicker — no Chromatic snapshots; visual states live in DateTimePicker.stories.tsx.
 */
import type { Canvas } from '@alienfast/ui/test/Canvas'
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import dayjs, { type Dayjs } from 'dayjs'
import { useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import {
  clearDateFieldAll,
  clearDateSection,
  type DateSection,
  enterDateSection,
  enterMeridiem,
  expectInvalidDate,
  expectNoInvalidDate,
  INVALID_DATE,
  leaveField,
  settle,
  type UnacceptableDateEntry,
} from '../test/enterDate.ts'
import { changeHiddenInput } from './changeHiddenInput.ts'
import {
  type DateTimePickerStory,
  DateTimePickerSubmitStory,
  dateTimePickerMeta,
} from './DateTimePicker.stories.shared.tsx'

const meta = {
  ...dateTimePickerMeta,
  parameters: { ...dateTimePickerMeta.parameters, ...Chromatic.behavior },
  title: 'form/date/DateTimePicker',
} satisfies Meta<typeof DateTimePickerStory>

export default meta
type Story = StoryObj<typeof meta>

// The mechanism behind these arms is the date-entry check shared by DateText, DatePicker and DateTimePicker (useDateEntry), pinned at DateText's stories; these
// arms pin that DateTimePicker is wired to it, and what the time sections add: MUI X calls onChange only once every date AND time section is filled, and
// clearing any one section, Hours included, nulls the value, so a half-erased date-time reaches the form as null just as a half-erased date does.
const onSubmit = fn()

const ALL_SECTIONS: readonly DateSection[] = [
  'Month',
  'Day',
  'Year',
  'Hours',
  'Minutes',
  'Meridiem',
]

const clearEverySection = async (canvas: Canvas) => {
  for (const name of ALL_SECTIONS) await clearDateSection(canvas, name)
}

const enterTime = async (canvas: Canvas) => {
  await enterDateSection(canvas, 'Hours', 2)
  await enterDateSection(canvas, 'Minutes', 30)
  await enterMeridiem(canvas, 'PM')
}

/** The form's value as the Value caption prints it: an ISO instant, parsed back to the local clock the sections show. */
const readValue = (canvas: Canvas): Dayjs | null => {
  const raw = canvas
    .getByText(/Value:/)
    .textContent?.replace('Value:', '')
    .trim()
  return raw ? dayjs(JSON.parse(raw) as string) : null
}

/** 2027-02-10 2:30 PM, the clock reading every `repair` below restores. */
const SEED = '2027-02-10T14:30:00'

const repairDay = (canvas: Canvas) => enterDateSection(canvas, 'Day', 10)

// In an order where each `repair` leaves the date-time the next `corrupt` starts from, so one mounted field walks all of them.
const unacceptableDateTimeEntries: readonly UnacceptableDateEntry[] = [
  {
    corrupt: (canvas) => clearDateSection(canvas, 'Day'),
    label: 'a Day cleared over a date-time',
    repair: repairDay,
  },
  {
    corrupt: (canvas) => clearDateSection(canvas, 'Hours'),
    label: 'Hours cleared over a date-time (date complete, time partial)',
    repair: (canvas) => enterDateSection(canvas, 'Hours', 2),
  },
  {
    corrupt: (canvas) => enterDateSection(canvas, 'Day', 31),
    label: 'an impossible date over a date-time',
    repair: repairDay,
  },
  {
    corrupt: async (canvas) => {
      await clearEverySection(canvas)
      await enterDateSection(canvas, 'Month', 2)
      await enterDateSection(canvas, 'Day', 31)
      await enterDateSection(canvas, 'Year', 2027)
      await enterDateSection(canvas, 'Hours', 2)
      await enterDateSection(canvas, 'Minutes', 30)
      // A section that completes an impossible date-time, pasted or typed, is dropped by MUI X, so this Meridiem is not waited on to land.
      await userEvent.click(canvas.getByRole('spinbutton', { name: 'Meridiem' }), {
        pointerEventsCheck: 0,
      })
      await userEvent.paste('PM')
    },
    label: 'an impossible date and a time without its Meridiem, typed into an emptied field',
    repair: async (canvas) => {
      await repairDay(canvas)
      await enterMeridiem(canvas, 'PM')
    },
  },
  {
    corrupt: async (canvas) => {
      await clearEverySection(canvas)
      await enterDateSection(canvas, 'Month', 2)
      await enterDateSection(canvas, 'Day', 31)
      await enterDateSection(canvas, 'Year', 2027)
    },
    label: 'an impossible date with no time typed into an emptied field',
    repair: async (canvas) => {
      await repairDay(canvas)
      await enterTime(canvas)
    },
  },
  {
    corrupt: async (canvas) => {
      await clearDateSection(canvas, 'Year')
      await enterDateSection(canvas, 'Year', 202)
    },
    label: 'a Year left at 202 with a time',
    repair: (canvas) => enterDateSection(canvas, 'Year', 2027),
  },
  {
    corrupt: (canvas) => enterDateSection(canvas, 'Year', 2100),
    label: 'a Year past 2099 with a time',
    repair: (canvas) => enterDateSection(canvas, 'Year', 2027),
  },
]

const renderNullable: Story['render'] = (args) => (
  <DateTimePickerSubmitStory {...args} onSubmit={onSubmit} schemaKind="nullable" />
)
const renderRequired: Story['render'] = (args) => (
  <DateTimePickerSubmitStory {...args} onSubmit={onSubmit} schemaKind="required" />
)

export const LeavingAnUnacceptableEntryShowsItsError: Story = {
  args: { model: SEED },
  play: async ({ canvasElement, step }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)
    await canvas.findByRole('spinbutton', { name: 'Month' })

    for (const entry of unacceptableDateTimeEntries) {
      await step(entry.label, async () => {
        await entry.corrupt(canvas)
        await leaveField(canvas)
        await expectInvalidDate(canvas)

        await entry.repair(canvas)
        await expectNoInvalidDate(canvas)
      })
    }
  },
  render: renderNullable,
}

export const ClickingSaveInsideAnUnacceptableEntryRefusesSubmit: Story = {
  args: { model: SEED },
  play: async ({ canvasElement, step }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)
    await canvas.findByRole('spinbutton', { name: 'Month' })

    for (const entry of unacceptableDateTimeEntries) {
      await step(entry.label, async () => {
        // Nothing has left the field yet, so Save is enabled; its mousedown is the blur that raises the error.
        await entry.corrupt(canvas)
        const save = canvas.getByRole('button', { name: 'Save' })
        await waitFor(() => expect(save).toBeEnabled())
        await userEvent.click(save)

        await expectInvalidDate(canvas)
        await settle()
        await expect(onSubmit).not.toHaveBeenCalled()

        await entry.repair(canvas)
        await expectNoInvalidDate(canvas)
      })
    }
  },
  render: renderNullable,
}

export const EnterInsideAnUnacceptableEntryRefusesSubmit: Story = {
  args: { model: SEED },
  play: async ({ canvasElement, step }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)
    await canvas.findByRole('spinbutton', { name: 'Month' })

    for (const entry of unacceptableDateTimeEntries) {
      await step(entry.label, async () => {
        // Enter submits without a blur, so only the submit-time check can see the entry.
        await entry.corrupt(canvas)
        await userEvent.keyboard(
          '{Enter}',
          stopWhenDetached(canvas.getByRole('spinbutton', { name: 'Month' })),
        )
        await expectInvalidDate(canvas)
        await expect(onSubmit).not.toHaveBeenCalled()

        await entry.repair(canvas)
        await expectNoInvalidDate(canvas)
      })
    }
  },
  render: renderNullable,
}

export const FullClearOnANullableSchemaSubmitsNull: Story = {
  args: { model: SEED },
  play: async ({ canvasElement, step }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)

    await step('Clear every section', async () => {
      await clearEverySection(canvas)
    })
    await step('Leave the field and save', async () => {
      await leaveField(canvas)
      const save = canvas.getByRole('button', { name: 'Save' })
      await waitFor(() => expect(save).toBeEnabled())
      await expectNoInvalidDate(canvas)
      await userEvent.click(save)
      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
      await expect(onSubmit.mock.calls[0]?.[0]).toEqual({ datetime: null })
    })
  },
  render: renderNullable,
}

export const SelectAllClearOnANullableSchemaSubmitsNull: Story = {
  args: { model: SEED },
  play: async ({ canvasElement, step }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)

    await step('Select all and clear', () => clearDateFieldAll(canvas))
    await step('Leave the field and save', async () => {
      await leaveField(canvas)
      const save = canvas.getByRole('button', { name: 'Save' })
      await waitFor(() => expect(save).toBeEnabled())
      await expectNoInvalidDate(canvas)
      await userEvent.click(save)
      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
      await expect(onSubmit.mock.calls[0]?.[0]).toEqual({ datetime: null })
    })
  },
  render: renderNullable,
}

export const FullClearOnARequiredSchemaShowsRequired: Story = {
  args: { model: SEED },
  play: async ({ canvasElement }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)

    await clearEverySection(canvas)
    await leaveField(canvas)

    await waitFor(() =>
      expect(canvas.getByRole('group')).toHaveAccessibleDescription(/is required/i),
    )
    await expect(canvas.queryByText(INVALID_DATE)).toBeNull()
  },
  render: renderRequired,
}

export const SelectAllClearOnARequiredSchemaShowsRequired: Story = {
  args: { model: SEED },
  play: async ({ canvasElement }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)

    await clearDateFieldAll(canvas)
    await leaveField(canvas)

    await waitFor(() =>
      expect(canvas.getByRole('group')).toHaveAccessibleDescription(/is required/i),
    )
    await expect(canvas.queryByText(INVALID_DATE)).toBeNull()
  },
  render: renderRequired,
}

export const CompletingTheEntryClearsTheErrorAndSubmits: Story = {
  args: { model: SEED },
  play: async ({ canvasElement, step }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)

    await step('Leave a Day cleared', async () => {
      await clearDateSection(canvas, 'Day')
      await leaveField(canvas)
      await expectInvalidDate(canvas)
    })
    await step('Complete the date-time and save', async () => {
      await enterDateSection(canvas, 'Day', 20)
      await expectNoInvalidDate(canvas)
      const save = canvas.getByRole('button', { name: 'Save' })
      await waitFor(() => expect(save).toBeEnabled())
      await userEvent.click(save)
      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))

      // Compared on the local clock the sections show, so the assertion holds at every UTC offset.
      const values = onSubmit.mock.calls[0]?.[0] as { datetime: Dayjs }
      await expect(dayjs(values.datetime).format('YYYY-MM-DD HH:mm')).toBe('2027-02-20 14:30')
    })
  },
  render: renderNullable,
}

export const TypingSectionBySectionKeepsEverySection: Story = {
  args: { model: undefined },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)
    const section = (name: DateSection) => canvas.getByRole('spinbutton', { name })
    const expectSection = (name: DateSection, valueNow: string) =>
      waitFor(() => expect(section(name)).toHaveAttribute('aria-valuenow', valueNow))

    // A schema-less form has no async validator, so keystrokes are safe here (see enterDate.ts for why a schema field pastes).
    const monthSection = await canvas.findByRole('spinbutton', { name: 'Month' })
    await userEvent.click(monthSection)
    await step('Month', async () => {
      await userEvent.keyboard('12', stopWhenDetached(monthSection))
      await expectSection('Month', '12')
    })
    await step('Day', async () => {
      await userEvent.keyboard('10', stopWhenDetached(monthSection))
      await expectSection('Day', '10')
      await expectSection('Month', '12')
    })
    await step('Year', async () => {
      await userEvent.keyboard('2025', stopWhenDetached(monthSection))
      await expectSection('Year', '2025')
      await expectSection('Day', '10')
      // A date alone is not a value: MUI X reports none until the time is filled in too.
      await expect(readValue(canvas)).toBeNull()
    })
    await step('Hours and Minutes', async () => {
      await userEvent.keyboard('0345', stopWhenDetached(monthSection))
      await expectSection('Hours', '3')
      await expectSection('Minutes', '45')
      await expectSection('Year', '2025')
    })
    await step('Meridiem', async () => {
      await userEvent.keyboard('P', stopWhenDetached(monthSection))
      await waitFor(() =>
        expect(readValue(canvas)?.format('YYYY-MM-DD HH:mm')).toBe('2025-12-10 15:45'),
      )
    })

    await leaveField(canvas)
    await expect(canvas.queryByText(INVALID_DATE)).toBeNull()
  },
}

export const TypingInsideATouchedFieldRaisesNoError: Story = {
  args: { model: SEED },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)

    // The error shows only on a touched field, so touch it first: otherwise nothing below could ever fail.
    await userEvent.click(await canvas.findByRole('spinbutton', { name: 'Month' }), {
      pointerEventsCheck: 0,
    })
    await leaveField(canvas)

    const expectQuietWhileFocused = async () => {
      await settle()
      await expect(canvas.queryByText(INVALID_DATE)).toBeNull()
      await expect(document.activeElement?.getAttribute('role')).toBe('spinbutton')
    }

    await step('Clear every section one at a time', async () => {
      for (const name of ALL_SECTIONS) {
        await clearDateSection(canvas, name)
        await expectQuietWhileFocused()
      }
    })
    await step('Enter them again one at a time', async () => {
      await enterDateSection(canvas, 'Month', 3)
      await expectQuietWhileFocused()
      await enterDateSection(canvas, 'Day', 15)
      await expectQuietWhileFocused()
      await enterDateSection(canvas, 'Year', 2027)
      await expectQuietWhileFocused()
      await enterDateSection(canvas, 'Hours', 2)
      await expectQuietWhileFocused()
      await enterDateSection(canvas, 'Minutes', 30)
      await expectQuietWhileFocused()
      await enterMeridiem(canvas, 'PM')
      await expectQuietWhileFocused()
    })
  },
  render: renderNullable,
}

const REPLACE_TESTID = 'replace-model'

// The button lives outside the Form because it owns the model the Form is initialized from, as a refetch would replace it.
function ModelReplacementStory(args: Parameters<typeof DateTimePickerSubmitStory>[0]) {
  const [model, setModel] = useState(args.model)
  return (
    <>
      <button
        type="button"
        data-testid={REPLACE_TESTID}
        onClick={() => setModel('2028-05-05T09:15:00')}
      >
        replace model
      </button>
      <DateTimePickerSubmitStory {...args} model={model} />
    </>
  )
}

export const ReplacingTheModelClearsTheRefusal: Story = {
  args: { model: SEED },
  play: async ({ canvasElement }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)
    await clearDateSection(canvas, 'Day')
    await leaveField(canvas)
    await expectInvalidDate(canvas)

    await userEvent.click(canvas.getByTestId(REPLACE_TESTID), { pointerEventsCheck: 0 })

    await expectNoInvalidDate(canvas)
    await waitFor(() =>
      expect(canvas.getByRole('spinbutton', { name: 'Day' })).toHaveAttribute('aria-valuenow', '5'),
    )
    // The replaced model leaves the form pristine, so an edit is what enables Save.
    await enterDateSection(canvas, 'Minutes', 45)
    const save = canvas.getByRole('button', { name: 'Save' })
    await waitFor(() => expect(save).toBeEnabled())
    await userEvent.click(save)
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    const values = onSubmit.mock.calls[0]?.[0] as { datetime: Dayjs }
    await expect(dayjs(values.datetime).format('YYYY-MM-DD HH:mm')).toBe('2028-05-05 09:45')
  },
  render: (args) => <ModelReplacementStory {...args} onSubmit={onSubmit} schemaKind="nullable" />,
}

// DateTimePicker keeps MUI X's own onChange on the hidden input, which parses by the display format, so an ISO string is rejected and the field blanks.
// DatePicker forwards final-form's handler instead, which accepts it; that side is pinned at DatePicker's stories.
export const HiddenInputChangeGoesToTheMuiHandler: Story = {
  args: { model: SEED },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('spinbutton', { name: 'Month' })
    changeHiddenInput(canvasElement, '2026-01-02T09:15:00')

    await waitFor(() => expect(canvas.getByText(/Value:/)).toHaveTextContent('Value: null'))
    await expect(canvas.getByRole('spinbutton', { name: 'Year' })).toHaveTextContent('YYYY')
  },
}
