/**
 * Assertion tests for DatePicker — no Chromatic snapshots; visual states live in DatePicker.stories.tsx.
 */
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import { Caption } from '@alienfast/ui/typo'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import dayjs, { type Dayjs } from 'dayjs'
import { useState } from 'react'
import { FormSpy } from 'react-final-form'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'
import { Form } from '../Form.tsx'
import {
  clearDateFieldAll,
  clearDateSection,
  type DateSection,
  enterDate,
  enterDateSection,
  expectInvalidDate,
  expectNoInvalidDate,
  INVALID_DATE,
  leaveField,
  settle,
  unacceptableDateEntries,
} from '../test/enterDate.ts'
import { changeHiddenInput } from './changeHiddenInput.ts'
import {
  DatePickerStory,
  DatePickerSubmitStory,
  datePickerMeta,
} from './DatePicker.stories.shared.tsx'
import { DatePicker } from './index.ts'

const meta = {
  ...datePickerMeta,
  parameters: { ...datePickerMeta.parameters, ...Chromatic.behavior },
  title: 'form/date/DatePicker',
} satisfies Meta<typeof DatePickerStory>

export default meta
type Story = StoryObj<typeof meta>

export const DateOnlyTextEntry: Story = {
  args: {
    dateOnly: true,
    model: undefined,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // MUI X DatePicker uses spinbuttons for each date section
    const monthInput = await canvas.findByRole('spinbutton', { name: 'Month' })

    // Focus the month field and type the full date using keyboard
    // MUI X auto-advances between sections, so we just type continuously
    await userEvent.click(monthInput)
    await userEvent.keyboard('12102025', stopWhenDetached(monthInput))

    // Under dateOnly, form state must be the calendar day that was typed, byte for byte. An offset-tolerant match is
    // what let a UTC-shifted ISO timestamp ship undetected: it passed at every non-positive offset and only failed
    // east of Greenwich.
    const valueCaption = await canvas.findByText(/Value:/)
    await expect(valueCaption).toHaveTextContent('Value: "2025-12-10"')
  },
}

export const DefaultModeSubmitsCalendarDay: Story = {
  args: {
    model: undefined,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const monthInput = await canvas.findByRole('spinbutton', { name: 'Month' })

    await userEvent.click(monthInput)
    await userEvent.keyboard('12102025', stopWhenDetached(monthInput))

    // Without dateOnly, form state is a Dayjs instant, which the caption serializes as its ISO string; that string shifts the calendar day by the
    // runner's own UTC offset, so this round-trips it back to local time instead of pinning a UTC string, and stays correct at every offset. The ISO
    // check is what tells an instant from a bare 'YYYY-MM-DD', which dayjs parses to the same day.
    const valueCaption = await canvas.findByText(/Value:/)
    const match = valueCaption.textContent?.match(/Value: "([^"]+)"/)
    if (!match) throw new Error(`Expected an ISO value in "${valueCaption.textContent}"`)
    await expect(match[1]).toBe(dayjs(match[1]).toISOString())
    await expect(dayjs(match[1]).format('YYYY-MM-DD')).toBe('2025-12-10')
  },
}

export const YearRetypeKeepsOtherSections: Story = {
  args: {
    dateOnly: true,
    model: '2026-06-27',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const monthInput = await canvas.findByRole('spinbutton', { name: 'Month' })
    const dayInput = await canvas.findByRole('spinbutton', { name: 'Day' })
    const yearInput = await canvas.findByRole('spinbutton', { name: 'Year' })

    // Retype only the year of an already-filled dateOnly date. Each keystroke that completes a date is accepted into
    // form state and echoes straight back — measured sequence for typing '2025' into a '2026-06-27' model:
    // '2026-06-27' -> null -> '0202-06-27' -> '2025-06-27'.
    await userEvent.click(yearInput)
    await userEvent.keyboard('2025', stopWhenDetached(yearInput))

    // The sections beside the year must survive. Re-deriving the picker's Dayjs from that echo hands MUI X a value it
    // is not already holding, which resets its section state and blanks the field to MM/DD/YYYY mid-entry.
    await expect(monthInput).toHaveTextContent('06')
    await expect(dayInput).toHaveTextContent('27')
    await expect(yearInput).toHaveTextContent('2025')
  },
}

const CLEAR_TESTID = 'clear-model'

// Pins no component behavior — the model swap is value-identical to "nothing happened" as far as form state is
// concerned, so no change to the resync logic can redden `expect(clearFired).toHaveBeenCalled()`. Its value is
// diagnostic: it tells a harness misfire (the click never landed) apart from a real regression, when reading a red run.
const clearFired = fn()

// A refetch delivering a null date is a new `model` object, not a form.change: with form state already null, final-form's
// change returns early on an equal value and nothing re-renders. The button lives outside the Form because it owns the
// model the Form is initialized from.
function ModelClearStory() {
  const [model, setModel] = useState<{ date: string | null }>({ date: '2026-06-27' })
  return (
    <>
      <button
        type="button"
        data-testid={CLEAR_TESTID}
        onClick={() => {
          setModel({ date: null })
          clearFired()
        }}
      >
        clear model
      </button>
      <Form model={model}>
        <DatePicker dateOnly name="date" />
        <FormSpy subscription={{ values: true }}>
          {({ values }) => <Caption id="date-value">Value: {JSON.stringify(values?.date)}</Caption>}
        </FormSpy>
      </Form>
    </>
  )
}

export const ModelClearResetsInvalidDisplay: Story = {
  // Required by the meta type; this story renders its own wrapper, which owns the model it swaps.
  args: { dateOnly: true, model: '2026-06-27' },
  play: async ({ canvasElement }) => {
    clearFired.mockClear()
    const canvas = within(canvasElement)

    // June has 30 days, so MUI hands back a non-null invalid Dayjs rather than the null a Backspace produces — which
    // is what leaves the sections showing 06/31/2026. onAccept still writes that invalid date, and parse collapses it
    // to null, so form state is null while the display is not.
    const dayInput = await canvas.findByRole('spinbutton', { name: 'Day' })
    await userEvent.click(dayInput)
    await userEvent.keyboard('31', stopWhenDetached(dayInput))
    await expect(await canvas.findByRole('spinbutton', { name: 'Day' })).toHaveTextContent('31')
    await expect(await canvas.findByText(/Value:/)).toHaveTextContent('Value: null')
    await leaveField(canvas)
    await expectInvalidDate(canvas)

    await userEvent.click(canvas.getByTestId(CLEAR_TESTID), { pointerEventsCheck: 0 })
    await expect(clearFired).toHaveBeenCalled()

    // The resync crosses more than one commit — setModel, final-form's reinitialize, the field's notify-driven
    // render, this component's passive effect, then MUI's section repaint — more than userEvent.click's single
    // act() flush is guaranteed to carry through in one pass, so the outcome needs a retried wait.
    await waitFor(() => {
      expect(canvas.getByRole('spinbutton', { name: 'Month' })).toHaveTextContent('MM')
      expect(canvas.getByRole('spinbutton', { name: 'Day' })).toHaveTextContent('DD')
      expect(canvas.getByRole('spinbutton', { name: 'Year' })).toHaveTextContent('YYYY')
    })
    await expectNoInvalidDate(canvas)
  },
  render: () => <ModelClearStory />,
}

// Pins the `!modelReset` half of the first clause, which the other arms' mutants survive: reaching a stale pending
// stamp needs a write form state never notifies. Clearing the sections drives value to null, after which each further
// accepted-but-invalid entry stamps the ref and then early-returns inside final-form's change, so no effect run
// consumes it. Without `!modelReset` the model reset matches that stale null echo and pins the invalid display — the
// same defect that guard fixes, reached by a different route.
export const ModelClearAfterUnnotifiedWrite: Story = {
  args: { dateOnly: true, model: '2026-06-27' },
  play: async ({ canvasElement }) => {
    clearFired.mockClear()
    const canvas = within(canvasElement)

    const monthInput = await canvas.findByRole('spinbutton', { name: 'Month' })
    await userEvent.click(monthInput)
    await userEvent.keyboard('{Backspace}', stopWhenDetached(monthInput))
    const dayInput = canvas.getByRole('spinbutton', { name: 'Day' })
    await userEvent.click(dayInput)
    await userEvent.keyboard('{Backspace}', stopWhenDetached(dayInput))
    const yearInput = canvas.getByRole('spinbutton', { name: 'Year' })
    await userEvent.click(yearInput)
    await userEvent.keyboard('{Backspace}', stopWhenDetached(yearInput))
    await expect(await canvas.findByText(/Value:/)).toHaveTextContent('Value: null')

    // February never has 31 days, so form state stays null across every keystroke here.
    const monthSection = canvas.getByRole('spinbutton', { name: 'Month' })
    await userEvent.click(monthSection)
    await userEvent.keyboard('02311996', stopWhenDetached(monthSection))
    await expect(canvas.getByRole('spinbutton', { name: 'Month' })).toHaveTextContent('02')
    await expect(canvas.getByRole('spinbutton', { name: 'Day' })).toHaveTextContent('31')
    await expect(await canvas.findByText(/Value:/)).toHaveTextContent('Value: null')
    await leaveField(canvas)
    await expectInvalidDate(canvas)

    await userEvent.click(canvas.getByTestId(CLEAR_TESTID), { pointerEventsCheck: 0 })
    await expect(clearFired).toHaveBeenCalled()

    await waitFor(() => {
      expect(canvas.getByRole('spinbutton', { name: 'Month' })).toHaveTextContent('MM')
      expect(canvas.getByRole('spinbutton', { name: 'Day' })).toHaveTextContent('DD')
      expect(canvas.getByRole('spinbutton', { name: 'Year' })).toHaveTextContent('YYYY')
    })
    await expectNoInvalidDate(canvas)
  },
  render: () => <ModelClearStory />,
}

// The date-entry check these arms exercise is shared by DateText, DatePicker and DateTimePicker (useDateEntry) and pinned in full at DateText.behavior; each
// component runs every row because each wires the check through its own blur and onChange/onAccept paths. The rows run here in dateOnly mode, which stores
// the 'YYYY-MM-DD' day (an impossible date collapses to null); their Dayjs-value shape is pinned at DateTimePicker.behavior's matching rows, and the Instant
// arms below pin DatePicker's own mode wiring through the stored value's shape.
const onSubmit = fn<(values: { date: Dayjs | string | null }) => void>()
const SEED = '2027-03-15'

const submittedDate = () => onSubmit.mock.calls[0]?.[0].date

/**
 * The submitted value's calendar day: byte for byte under dateOnly; for an instant, a Dayjs whose local calendar day matches, since its ISO string depends on
 * the timezone.
 */
const expectSubmittedDay = async (dateOnly: boolean, day: string) => {
  if (dateOnly) {
    await expect(submittedDate()).toBe(day)
    return
  }
  await expect(dayjs.isDayjs(submittedDate())).toBe(true)
  await expect(dayjs(submittedDate()).format('YYYY-MM-DD')).toBe(day)
}

const renderNullable: Story['render'] = (args) => (
  <DatePickerSubmitStory {...args} onSubmit={onSubmit} schemaKind="nullable" />
)
const renderRequired: Story['render'] = (args) => (
  <DatePickerSubmitStory {...args} onSubmit={onSubmit} schemaKind="required" />
)

const leavingAnUnacceptableEntryPlay: Story['play'] = async ({ canvasElement, step }) => {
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
}

const clickingSaveInsideAnUnacceptableEntryPlay: Story['play'] = async ({
  canvasElement,
  step,
}) => {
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
}

const enterInsideAnUnacceptableEntryPlay: Story['play'] = async ({ canvasElement, step }) => {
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
}

const fullClearNullablePlay: Story['play'] = async ({ canvasElement, step }) => {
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
}

const fullClearRequiredPlay: Story['play'] = async ({ canvasElement }) => {
  onSubmit.mockClear()
  const canvas = within(canvasElement)

  await clearDateSection(canvas, 'Month')
  await clearDateSection(canvas, 'Day')
  await clearDateSection(canvas, 'Year')
  await leaveField(canvas)

  await waitFor(() => expect(canvas.getByRole('group')).toHaveAccessibleDescription(/is required/i))
  await expect(canvas.queryByText(INVALID_DATE)).toBeNull()
}

const selectAllClearNullablePlay: Story['play'] = async ({ canvasElement, step }) => {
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
}

const selectAllClearRequiredPlay: Story['play'] = async ({ canvasElement }) => {
  onSubmit.mockClear()
  const canvas = within(canvasElement)

  await clearDateFieldAll(canvas)
  await leaveField(canvas)

  await waitFor(() => expect(canvas.getByRole('group')).toHaveAccessibleDescription(/is required/i))
  await expect(canvas.queryByText(INVALID_DATE)).toBeNull()
}

const completingTheEntryPlay: Story['play'] = async ({ args, canvasElement, step }) => {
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
    await expectSubmittedDay(Boolean(args.dateOnly), '2027-03-20')
  })
}

const typingSectionBySectionPlay: Story['play'] = async ({ args, canvasElement, step }) => {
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

  const caption = await canvas.findByText(/Value:/)
  if (args.dateOnly) {
    await expect(caption).toHaveTextContent('Value: "2025-12-10"')
  } else {
    const match = caption.textContent?.match(/Value: "([^"]+)"/)
    if (!match) throw new Error(`Expected an ISO value in "${caption.textContent}"`)
    await expect(match[1]).toBe(dayjs(match[1]).toISOString())
    await expect(dayjs(match[1]).format('YYYY-MM-DD')).toBe('2025-12-10')
  }
}

const typingInsideATouchedFieldPlay: Story['play'] = async ({ canvasElement, step }) => {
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
}

const calendarRepairPlay: Story['play'] = async ({ args, canvasElement, step }) => {
  onSubmit.mockClear()
  const canvas = within(canvasElement)

  await step('Leave a Day cleared and open the calendar', async () => {
    await clearDateSection(canvas, 'Day')
    // Opening the calendar blurs the field, so the error shows from here on; picking a day is what must clear it.
    await userEvent.click(canvas.getByRole('button', { name: /choose date/i }), {
      pointerEventsCheck: 0,
    })
    await expectInvalidDate(canvas)
  })
  await step('Pick a day', async () => {
    await userEvent.click(await screen.findByRole('gridcell', { name: '20' }), {
      pointerEventsCheck: 0,
    })
    await expectNoInvalidDate(canvas)
    // A partial entry leaves the calendar on the reference month rather than the seed's, which moves with the clock, so the picked day is judged
    // against the month and year the pick wrote into the sections.
    const picked = await waitFor(() => {
      const read = (name: string) =>
        canvas.getByRole('spinbutton', { name }).getAttribute('aria-valuenow')
      const [month, day, year] = [read('Month'), read('Day'), read('Year')]
      if (day !== '20' || !month || !year)
        throw new Error('the picked day did not reach the sections')
      return `${year}-${month.padStart(2, '0')}-${day}`
    })
    const save = canvas.getByRole('button', { name: 'Save' })
    await waitFor(() => expect(save).toBeEnabled())
    await userEvent.click(save)
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    await expectSubmittedDay(Boolean(args.dateOnly), picked)
  })
}

export const DateOnlyLeavingAnUnacceptableEntryShowsItsError: Story = {
  args: { dateOnly: true, model: SEED },
  play: leavingAnUnacceptableEntryPlay,
  render: renderNullable,
}

export const DateOnlyClickingSaveInsideAnUnacceptableEntryRefusesSubmit: Story = {
  args: { dateOnly: true, model: SEED },
  play: clickingSaveInsideAnUnacceptableEntryPlay,
  render: renderNullable,
}

export const DateOnlyEnterInsideAnUnacceptableEntryRefusesSubmit: Story = {
  args: { dateOnly: true, model: SEED },
  play: enterInsideAnUnacceptableEntryPlay,
  render: renderNullable,
}

export const DateOnlyFullClearOnANullableSchemaSubmitsNull: Story = {
  args: { dateOnly: true, model: SEED },
  play: fullClearNullablePlay,
  render: renderNullable,
}

export const DateOnlyFullClearOnARequiredSchemaShowsRequired: Story = {
  args: { dateOnly: true, model: SEED },
  play: fullClearRequiredPlay,
  render: renderRequired,
}

export const DateOnlySelectAllClearOnANullableSchemaSubmitsNull: Story = {
  args: { dateOnly: true, model: SEED },
  play: selectAllClearNullablePlay,
  render: renderNullable,
}

export const DateOnlySelectAllClearOnARequiredSchemaShowsRequired: Story = {
  args: { dateOnly: true, model: SEED },
  play: selectAllClearRequiredPlay,
  render: renderRequired,
}

export const DateOnlyCompletingTheEntryClearsTheErrorAndSubmits: Story = {
  args: { dateOnly: true, model: SEED },
  play: completingTheEntryPlay,
  render: renderNullable,
}

export const InstantCompletingTheEntryClearsTheErrorAndSubmits: Story = {
  args: { dateOnly: false, model: SEED },
  play: completingTheEntryPlay,
  render: renderNullable,
}

export const DateOnlyTypingSectionBySectionKeepsEverySection: Story = {
  args: { dateOnly: true, model: undefined },
  play: typingSectionBySectionPlay,
}

export const InstantTypingSectionBySectionKeepsEverySection: Story = {
  args: { dateOnly: false, model: undefined },
  play: typingSectionBySectionPlay,
}

export const DateOnlyTypingInsideATouchedFieldRaisesNoError: Story = {
  args: { dateOnly: true, model: SEED },
  play: typingInsideATouchedFieldPlay,
  render: renderNullable,
}

export const DateOnlyCalendarPickRepairsAPartialEntry: Story = {
  args: { dateOnly: true, model: SEED },
  play: calendarRepairPlay,
  render: renderNullable,
}

export const InstantCalendarPickRepairsAPartialEntry: Story = {
  args: { dateOnly: false, model: SEED },
  play: calendarRepairPlay,
  render: renderNullable,
}

function ReseedStory(args: Parameters<typeof DatePickerStory>[0]) {
  const [model, setModel] = useState(args.model)
  return (
    <>
      <button type="button" data-testid="reseed" onClick={() => setModel('2028-05-05')}>
        reseed
      </button>
      <DatePickerStory {...args} model={model} />
    </>
  )
}

export const TypingBackToTheCommittedDateWritesTheForm: Story = {
  args: { dateOnly: true, model: '2027-03-15' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('spinbutton', { name: 'Month' })
    await userEvent.click(canvas.getByTestId('reseed'), { pointerEventsCheck: 0 })
    await waitFor(() =>
      expect(canvas.getByRole('spinbutton', { name: 'Year' })).toHaveAttribute(
        'aria-valuenow',
        '2028',
      ),
    )
    await expect(await canvas.findByText(/Value:/)).toHaveTextContent('Value: "2028-05-05"')
    await enterDate(canvas, '2027-03-15') // a whole-date paste: sections typed one by one move MUI's last-committed value
    await waitFor(() => expect(canvas.getByText(/Value:/)).toHaveTextContent('Value: "2027-03-15"'))
  },
  render: (args) => <ReseedStory {...args} />,
}

// MUI X spreads the htmlInput slot props after its own onChange on the hidden input, so the final-form handler DatePicker forwards replaces MUI's, which
// parses by the display format. The two part on an ISO string: final-form's parse accepts it and the sections follow, while MUI's handler would reject it
// and blank the field. DateTimePicker keeps MUI's handler, pinned at its own stories.
export const HiddenInputChangeGoesToTheFormHandler: Story = {
  args: { dateOnly: true, model: '2027-03-15' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('spinbutton', { name: 'Month' })
    changeHiddenInput(canvasElement, '2026-01-02')

    await waitFor(() => expect(canvas.getByText(/Value:/)).toHaveTextContent('Value: "2026-01-02"'))
    await expect(canvas.getByRole('spinbutton', { name: 'Year' })).toHaveTextContent('2026')
  },
}
