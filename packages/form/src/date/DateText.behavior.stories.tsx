/**
 * Assertion tests for DateText — no Chromatic snapshots; visual states live in DateText.stories.tsx.
 */
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import dayjs from 'dayjs'
import { useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import {
  clearDateFieldAll,
  clearDateSection,
  type DateSection,
  enterDateSection,
  expectDateEmpty,
  expectInvalidDate,
  expectNoInvalidDate,
  INVALID_DATE,
  leaveField,
  settle,
  unacceptableDateEntries,
} from '../test/enterDate.ts'
import { changeHiddenInput } from './changeHiddenInput.ts'
import {
  type DateTextStory,
  DateTextSubmitStory,
  dateTextMeta,
} from './DateText.stories.shared.tsx'

const meta = {
  ...dateTextMeta,
  parameters: { ...dateTextMeta.parameters, ...Chromatic.behavior },
  title: 'form/date/DateText',
} satisfies Meta<typeof DateTextStory>

export default meta
type Story = StoryObj<typeof meta>

export const TextEntry: Story = {
  args: {
    model: undefined,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // MUI X DateField uses spinbuttons for each date section
    const monthInput = await canvas.findByRole('spinbutton', { name: 'Month' })

    // Focus the month field and type the full date using keyboard
    // MUI X auto-advances between sections, so we just type continuously
    await userEvent.click(monthInput)
    await userEvent.keyboard('12102025', stopWhenDetached(monthInput))

    // Form state must be the calendar day that was typed, byte for byte: an offset-tolerant match passes at
    // non-positive offsets and misses the UTC shift east of Greenwich.
    const valueCaption = await canvas.findByText(/Value:/)
    await expect(valueCaption).toHaveTextContent('Value: "2025-12-10"')
  },
}

export const RetypeOverLongerDay: Story = {
  args: {
    // A seed whose day does not exist in the month about to be typed. Any 31st does.
    model: '2027-08-31',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const monthInput = await canvas.findByRole('spinbutton', { name: 'Month' })

    // Retyping a whole date over a seeded one is the ordinary way a user edits this field, and it walks through an
    // impossible intermediate: the moment the month reads 09 the day still reads 31, so the field holds September
    // 31. What must not happen is that intermediate reaching form state as a cleared value — the remaining digits
    // then land on sections the caret never advanced past and the field submits blank.
    await userEvent.click(monthInput)
    await userEvent.keyboard('09152026', stopWhenDetached(monthInput))

    const valueCaption = await canvas.findByText(/Value:/)
    await expect(valueCaption).toHaveTextContent('Value: "2026-09-15"')
  },
}

// The mechanism behind these arms is the date-entry check shared by DateText, DatePicker and DateTimePicker (useDateEntry). DateText is its home, and each
// component runs every row because each wires the check through its own blur and onChange/onAccept paths. They answer what the user sees after emptying
// part of a date, so Save never silently stores "no date".
const onSubmit = fn()

const renderNullable: Story['render'] = (args) => (
  <DateTextSubmitStory {...args} onSubmit={onSubmit} schemaKind="nullable" />
)
const renderRequired: Story['render'] = (args) => (
  <DateTextSubmitStory {...args} onSubmit={onSubmit} schemaKind="required" />
)

export const LeavingAnUnacceptableEntryShowsItsError: Story = {
  args: { model: '2027-03-15' },
  play: async ({ canvasElement, step }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)
    await canvas.findByRole('spinbutton', { name: 'Month' })

    for (const entry of unacceptableDateEntries) {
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
  args: { model: '2027-03-15' },
  play: async ({ canvasElement, step }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)
    await canvas.findByRole('spinbutton', { name: 'Month' })

    for (const entry of unacceptableDateEntries) {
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
  args: { model: '2027-03-15' },
  play: async ({ canvasElement, step }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)
    await canvas.findByRole('spinbutton', { name: 'Month' })

    for (const entry of unacceptableDateEntries) {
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

export const EmptyingTheFieldAfterARefusedEnterReenablesSave: Story = {
  args: { model: '2027-03-15' },
  play: async ({ canvasElement, step }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)

    await step('Enter is refused over a cleared Day', async () => {
      await clearDateSection(canvas, 'Day')
      await userEvent.keyboard(
        '{Enter}',
        stopWhenDetached(canvas.getByRole('spinbutton', { name: 'Month' })),
      )
      await expectInvalidDate(canvas)
      await expect(onSubmit).not.toHaveBeenCalled()
    })
    await step('Emptying the rest changes no value, yet the entry is fixed', async () => {
      await clearDateSection(canvas, 'Month')
      await clearDateSection(canvas, 'Year')
      await leaveField(canvas)
      await expectNoInvalidDate(canvas)
    })
    await step('Save submits null', async () => {
      const save = canvas.getByRole('button', { name: 'Save' })
      await waitFor(() => expect(save).toBeEnabled())
      await userEvent.click(save)
      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
      await expect(onSubmit.mock.calls[0]?.[0]).toEqual({ date: null })
    })
  },
  render: renderNullable,
}

export const SchemalessFormShowsTheErrorOnLeave: Story = {
  args: { model: '2027-03-15' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await clearDateSection(canvas, 'Day')
    await leaveField(canvas)
    await expectInvalidDate(canvas)
  },
}

const REPLACE_TESTID = 'replace-model'

// The button lives outside the Form because it owns the model the Form is initialized from, as a refetch would replace it.
function ModelReplacementStory(
  args: Parameters<typeof DateTextSubmitStory>[0] & { replacement: string | null },
) {
  const { replacement, ...rest } = args
  const [model, setModel] = useState(rest.model)
  return (
    <>
      <button type="button" data-testid={REPLACE_TESTID} onClick={() => setModel(replacement)}>
        replace model
      </button>
      <DateTextSubmitStory {...rest} model={model} />
    </>
  )
}

const renderReplacing =
  (replacement: string | null): Story['render'] =>
  (args) => (
    <ModelReplacementStory
      {...args}
      onSubmit={onSubmit}
      replacement={replacement}
      schemaKind="nullable"
    />
  )

const replaceModel = (canvas: ReturnType<typeof within>) =>
  userEvent.click(canvas.getByTestId(REPLACE_TESTID), { pointerEventsCheck: 0 })

export const ReplacingTheModelClearsTheRefusal: Story = {
  args: { model: '2027-03-15' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await clearDateSection(canvas, 'Day')
    await leaveField(canvas)
    await expectInvalidDate(canvas)

    await replaceModel(canvas)

    await expectNoInvalidDate(canvas)
    await waitFor(() => {
      expect(canvas.getByRole('spinbutton', { name: 'Day' })).toHaveAttribute('aria-valuenow', '5')
    })
  },
  render: renderReplacing('2028-05-05'),
}

export const ReplacingTheModelForgetsTheRejectionOfTheEntryItReplaced: Story = {
  args: { model: '2027-03-15' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await enterDateSection(canvas, 'Month', 2)
    await enterDateSection(canvas, 'Day', 31)

    await replaceModel(canvas)
    await waitFor(() => {
      expect(canvas.getByRole('spinbutton', { name: 'Day' })).toHaveAttribute('aria-valuenow', '5')
    })

    // Focusing and leaving without an edit asks the field for a verdict on the model's own date.
    await userEvent.click(canvas.getByRole('spinbutton', { name: 'Day' }), {
      pointerEventsCheck: 0,
    })
    await leaveField(canvas)
    await settle()
    await expect(canvas.queryByText(INVALID_DATE)).toBeNull()
  },
  render: renderReplacing('2028-05-05'),
}

export const ClearingTheModelOverAnImpossibleDateClearsTheRefusal: Story = {
  args: { model: '2027-03-15' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // An impossible date collapses to null in form state, so the model clearing to null moves only its initial value.
    await enterDateSection(canvas, 'Month', 2)
    await enterDateSection(canvas, 'Day', 31)
    await leaveField(canvas)
    await expectInvalidDate(canvas)

    await replaceModel(canvas)

    await expectNoInvalidDate(canvas)
    await waitFor(() => expectDateEmpty(canvas))
  },
  render: renderReplacing(null),
}

export const ClearingTheModelOverAPartialEntryEmptiesTheField: Story = {
  args: { model: '2027-03-15' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // A Day cleared over the seed leaves form state null already, so a model clear to null is a null over a null and writes nothing to the display.
    await clearDateSection(canvas, 'Day')
    await leaveField(canvas)
    await expectInvalidDate(canvas)

    await replaceModel(canvas)

    await expectNoInvalidDate(canvas)
    await waitFor(() => expectDateEmpty(canvas))
  },
  render: renderReplacing(null),
}

export const FullClearOnANullableSchemaSubmitsNull: Story = {
  args: { model: '2027-03-15' },
  play: async ({ canvasElement, step }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)

    await step('Clear every section', async () => {
      await clearDateSection(canvas, 'Month')
      await clearDateSection(canvas, 'Day')
      await clearDateSection(canvas, 'Year')
    })
    await step('Leave the field and save', async () => {
      await leaveField(canvas)
      const save = canvas.getByRole('button', { name: 'Save' })
      await waitFor(() => expect(save).toBeEnabled())
      await expectNoInvalidDate(canvas)
      await userEvent.click(save)
      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
      await expect(onSubmit.mock.calls[0]?.[0]).toEqual({ date: null })
    })
  },
  render: renderNullable,
}

export const SelectAllClearOnANullableSchemaSubmitsNull: Story = {
  args: { model: '2027-03-15' },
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
      await expect(onSubmit.mock.calls[0]?.[0]).toEqual({ date: null })
    })
  },
  render: renderNullable,
}

export const FullClearOnARequiredSchemaShowsRequired: Story = {
  args: { model: '2027-03-15' },
  play: async ({ canvasElement }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)

    await clearDateSection(canvas, 'Month')
    await clearDateSection(canvas, 'Day')
    await clearDateSection(canvas, 'Year')
    await leaveField(canvas)

    await waitFor(() =>
      expect(canvas.getByRole('group')).toHaveAccessibleDescription(/is required/i),
    )
    await expect(canvas.queryByText(INVALID_DATE)).toBeNull()
  },
  render: renderRequired,
}

export const SelectAllClearOnARequiredSchemaShowsRequired: Story = {
  args: { model: '2027-03-15' },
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
  args: { model: '2027-03-15' },
  play: async ({ canvasElement, step }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)

    await step('Leave a Day cleared', async () => {
      await clearDateSection(canvas, 'Day')
      await leaveField(canvas)
      await expectInvalidDate(canvas)
    })
    await step('Complete the date and save', async () => {
      await enterDateSection(canvas, 'Day', 20)
      await expectNoInvalidDate(canvas)
      const save = canvas.getByRole('button', { name: 'Save' })
      await waitFor(() => expect(save).toBeEnabled())
      await userEvent.click(save)
      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
      await expect(onSubmit.mock.calls[0]?.[0]).toEqual({ date: '2027-03-20' })
    })
  },
  render: renderNullable,
}

export const AnotherUnacceptableYearKeepsTheError: Story = {
  args: { model: '2027-03-15' },
  play: async ({ canvasElement }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)

    await clearDateSection(canvas, 'Year')
    await leaveField(canvas)
    await expectInvalidDate(canvas)

    // 0202 completes the date, which MUI rejects as out of range: the form value changes and validates again, and the error has to survive it.
    await enterDateSection(canvas, 'Year', 202)
    await settle()
    await expectInvalidDate(canvas)
  },
  render: renderNullable,
}

export const ClearingADayOverAnUnacceptableYearKeepsTheError: Story = {
  args: { model: '2027-03-15' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await enterDateSection(canvas, 'Year', 202)
    await leaveField(canvas)
    await expectInvalidDate(canvas)

    // The cleared Day turns the form value to null and validates again; the entry is still not acceptable.
    await clearDateSection(canvas, 'Day')
    await settle()
    await expectInvalidDate(canvas)
  },
  render: renderNullable,
}

export const TypingInsideATouchedFieldRaisesNoError: Story = {
  args: { model: '2027-03-15' },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)
    const SECTIONS: readonly DateSection[] = ['Month', 'Day', 'Year']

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
      for (const name of SECTIONS) {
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
    })
  },
  render: renderNullable,
}

export const ASiteRestrictionIsLeftToTheSchema: Story = {
  args: { disableFuture: true, model: '2020-03-15' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // MUI reports disableFuture for this date; it is the schema's rule to word, not a date the field refuses as malformed.
    await enterDateSection(canvas, 'Year', 2090)
    await leaveField(canvas)

    await waitFor(() => expect(canvas.getByText(/Date cannot be in the future/)).toBeVisible())
    await expect(canvas.queryByText(INVALID_DATE)).toBeNull()
  },
  render: (args) => <DateTextSubmitStory {...args} onSubmit={onSubmit} schemaKind="noFuture" />,
}

export const ASiteDateRangeIsLeftToTheSite: Story = {
  args: { minDate: dayjs('2027-01-01'), model: '2027-03-15' },
  play: async ({ canvasElement }) => {
    onSubmit.mockClear()
    const canvas = within(canvasElement)

    // MUI reports minDate for 2020 against the site's range, the same code it reports for a year before 1900: only the second is refused as malformed.
    await enterDateSection(canvas, 'Year', 2020)
    await leaveField(canvas)

    await settle()
    await expect(canvas.queryByText(INVALID_DATE)).toBeNull()
    const save = canvas.getByRole('button', { name: 'Save' })
    await waitFor(() => expect(save).toBeEnabled())
    await userEvent.click(save)
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    await expect(onSubmit.mock.calls[0]?.[0]).toEqual({ date: '2020-03-15' })
  },
  render: renderNullable,
}

export const TypingSectionBySectionKeepsEverySection: Story = {
  args: { model: undefined },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)
    const section = (name: string) => canvas.getByRole('spinbutton', { name })

    // A schema-less form has no async validator, so keystrokes are safe here (see enterDate.ts for why a schema field pastes).
    const monthSection = await canvas.findByRole('spinbutton', { name: 'Month' })
    await userEvent.click(monthSection)
    await step('Month', async () => {
      await userEvent.keyboard('12', stopWhenDetached(monthSection))
      await waitFor(() => expect(section('Month')).toHaveAttribute('aria-valuenow', '12'))
    })
    await step('Day', async () => {
      await userEvent.keyboard('10', stopWhenDetached(monthSection))
      await waitFor(() => expect(section('Day')).toHaveAttribute('aria-valuenow', '10'))
      await expect(section('Month')).toHaveAttribute('aria-valuenow', '12')
    })
    await step('Year', async () => {
      await userEvent.keyboard('2025', stopWhenDetached(monthSection))
      await waitFor(() => expect(section('Year')).toHaveAttribute('aria-valuenow', '2025'))
      await expect(section('Month')).toHaveAttribute('aria-valuenow', '12')
      await expect(section('Day')).toHaveAttribute('aria-valuenow', '10')
    })

    await expect(await canvas.findByText(/Value:/)).toHaveTextContent('Value: "2025-12-10"')
    await leaveField(canvas)
    await expect(canvas.queryByText(INVALID_DATE)).toBeNull()
  },
}

// DateText keeps MUI X's own onChange on the hidden input, as DateTimePicker does, so an ISO string is rejected by the display-format parse and the
// field blanks. DatePicker forwards final-form's handler instead; that side is pinned at DatePicker's stories.
export const HiddenInputChangeGoesToTheMuiHandler: Story = {
  args: { model: '2027-03-15' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText(/Value:/)).toHaveTextContent('Value: "2027-03-15"')
    changeHiddenInput(canvasElement, '2026-01-02')

    await waitFor(() => expect(canvas.getByText(/Value:/)).toHaveTextContent('Value: null'))
    await expect(canvas.getByRole('spinbutton', { name: 'Year' })).toHaveTextContent('YYYY')
  },
}
