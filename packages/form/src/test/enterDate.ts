/**
 * Date entry for story plays. A `userEvent.keyboard()` digit run through MUI X's date sections resets mid-entry under load when the field has an async
 * validator (any `@alienfast/form` field under a schema): the validator's late re-render races MUI X's pending-section ref, and the remaining digits land
 * in Year alone. A paste publishes the whole value once, so no intermediate date exists.
 *
 * `enterDate` fills date-only `MM/DD/YYYY` fields; a DateTimePicker goes through `enterDateSection` and `enterMeridiem`. A field with no async validator keeps
 * `keyboard()` where the story needs keystrokes.
 *
 * The invalid-date assertions below belong to the stories that render the `Value:` caption beside the field (`leaveField` clicks it to blur the field).
 */
import type { Canvas } from '@alienfast/ui/test/Canvas'
import { requireElement } from '@alienfast/ui/test/requireElement'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import dayjs from 'dayjs'
import { expect, userEvent, waitFor } from 'storybook/test'

/** The spinbuttons of a date or date-time field, by accessible name. */
export type DateSection = 'Day' | 'Hours' | 'Meridiem' | 'Minutes' | 'Month' | 'Year'

/** The sections that hold a number; Meridiem holds AM or PM and goes through `enterMeridiem`. */
export type NumericDateSection = Exclude<DateSection, 'Meridiem'>

/** The error text a date field shows for an entry that is not a date. */
export const INVALID_DATE = /Date must be in the format/

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

const SECTIONS: readonly NumericDateSection[] = ['Month', 'Day', 'Year']

const readSection = (scope: Canvas, name: DateSection): string | null =>
  scope.getByRole('spinbutton', { name }).getAttribute('aria-valuenow')

const expectCommitted = (scope: Canvas, name: NumericDateSection, expected: number): void => {
  const actual = readSection(scope, name)
  expect(
    actual,
    `date did not land: ${name} reads ${actual ?? 'empty'}, expected ${expected}`,
  ).toBe(String(expected))
}

/**
 * Pastes `isoDate` (`YYYY-MM-DD`, a real calendar date) into the one `MM/DD/YYYY` date field inside `scope`, then waits until its Month, Day and Year
 * sections have committed that value. Pass a scope holding a single field — a field's `group`, or the dialog when it has only one.
 */
export const enterDate = async (scope: Canvas, isoDate: string): Promise<void> => {
  const match = ISO_DATE.exec(isoDate)
  if (!match || dayjs(isoDate).format('YYYY-MM-DD') !== isoDate) {
    throw new Error(`enterDate expects a real calendar date as YYYY-MM-DD, got "${isoDate}"`)
  }
  const [, year, month, day] = match

  const monthSection = await scope.findByRole('spinbutton', { name: 'Month' })
  if (scope.queryAllByRole('spinbutton', { name: 'Hours' }).length > 0) {
    throw new Error(
      'enterDate fills date-only MM/DD/YYYY fields; a DateTimePicker must go through enterDateSection',
    )
  }

  await userEvent.click(monthSection, { pointerEventsCheck: 0 })
  await userEvent.paste(`${month}/${day}/${year}`)

  await waitFor(() => {
    if (SECTIONS.every((name) => readSection(scope, name) === null)) {
      throw new Error(
        `date did not land: the paste did not parse and every section reads empty. A field whose format is not MM/DD/YYYY parses "${month}/${day}/${year}" as null.`,
      )
    }
    expectCommitted(scope, 'Month', Number(month))
    expectCommitted(scope, 'Day', Number(day))
    expectCommitted(scope, 'Year', Number(year))
  })
}

/** Waits until the Month, Day and Year sections of the one date field inside `scope` read `isoDate` (`YYYY-MM-DD`): what a field shows before anyone types. */
export const expectDateValue = (scope: Canvas, isoDate: string): Promise<void> => {
  const match = ISO_DATE.exec(isoDate)
  if (!match) throw new Error(`expectDateValue expects YYYY-MM-DD, got "${isoDate}"`)
  const [, year, month, day] = match
  return waitFor(() => {
    expectCommitted(scope, 'Month', Number(month))
    expectCommitted(scope, 'Day', Number(day))
    expectCommitted(scope, 'Year', Number(year))
  })
}

/** Asserts the Month, Day and Year sections of the one date field inside `scope` are all empty. */
export const expectDateEmpty = (scope: Canvas): void => {
  for (const name of SECTIONS) {
    const actual = readSection(scope, name)
    expect(actual, `date is not empty: ${name} reads ${actual}`).toBeNull()
  }
}

/**
 * Pastes `value` into one section of the date field inside `scope`, leaving the others as they are, and waits for it to commit. The paste is padded to the
 * section's width: a bare `2` pasted into Month stays a pending single digit that MUI X cannot assemble into a date, so the field reads as invalid.
 */
export const enterDateSection = async (
  scope: Canvas,
  name: NumericDateSection,
  value: number,
): Promise<void> => {
  const section = await scope.findByRole('spinbutton', { name })
  await userEvent.click(section, { pointerEventsCheck: 0 })
  await userEvent.paste(String(value).padStart(name === 'Year' ? 4 : 2, '0'))
  await waitFor(() => expectCommitted(scope, name, value))
}

/** Backspaces one section of the date field inside `scope` empty, leaving the others as they are. */
export const clearDateSection = async (scope: Canvas, name: DateSection): Promise<void> => {
  const section = await scope.findByRole('spinbutton', { name })
  await userEvent.click(section, { pointerEventsCheck: 0 })
  await userEvent.keyboard('{Backspace}', stopWhenDetached(section))
  await waitFor(() => expect(readSection(scope, name), `${name} did not clear`).toBeNull())
}

/**
 * Select-all and backspace in the date field inside `scope`, which empties it from one action. MUI X then leaves the field in all-selected mode, where the
 * per-section spinbuttons no longer exist, so this waits on the `Value: null` caption beside the field instead; start from a field holding a date. The
 * group around the sections survives that mode, so it guards the keys.
 */
export const clearDateFieldAll = async (scope: Canvas): Promise<void> => {
  const section = await scope.findByRole('spinbutton', { name: 'Month' })
  const field = requireElement(section.closest('[role="group"]'), "the date field's section group")
  await userEvent.click(section, { pointerEventsCheck: 0 })
  await userEvent.keyboard('{Control>}a{/Control}{Backspace}', stopWhenDetached(field))
  await waitFor(() => expect(scope.getByText(/Value:/)).toHaveTextContent('Value: null'))
}

/** Pastes AM or PM into the Meridiem section of the date-time field inside `scope`, and waits for it to commit. */
export const enterMeridiem = async (scope: Canvas, meridiem: 'AM' | 'PM'): Promise<void> => {
  const section = await scope.findByRole('spinbutton', { name: 'Meridiem' })
  await userEvent.click(section, { pointerEventsCheck: 0 })
  await userEvent.paste(meridiem)
  // A filled Meridiem reports 0 for AM and 1 for PM.
  await waitFor(() => expect(readSection(scope, 'Meridiem')).toBe(meridiem === 'PM' ? '1' : '0'))
}

export const expectInvalidDate = (canvas: Canvas) =>
  waitFor(() => expect(canvas.getByText(INVALID_DATE)).toBeVisible())

export const expectNoInvalidDate = (canvas: Canvas) =>
  waitFor(() => expect(canvas.queryByText(INVALID_DATE)).toBeNull())

/** Clicking text outside the field moves focus to the body, which is the field's blur. */
export const leaveField = (canvas: Canvas) => userEvent.click(canvas.getByText(/Value:/))

/** Lets validation and any error it raises render, so an assertion that something did NOT appear has had the chance to fail. */
export const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 150))

export interface UnacceptableDateEntry {
  /** Puts the field into the entry from a complete, acceptable date; the focus stays inside the field. */
  corrupt: (scope: Canvas) => Promise<void>
  label: string
  /** Completes the entry again, leaving a complete, acceptable date. */
  repair: (scope: Canvas) => Promise<void>
}

/**
 * The entries a date-only field must refuse rather than save as null or as an out-of-range date, in an order where each `repair` leaves the date the next
 * `corrupt` starts from. One mounted field walks all of them, so a matrix of entries stays one play.
 */
export const unacceptableDateEntries: readonly UnacceptableDateEntry[] = [
  {
    corrupt: (scope) => clearDateSection(scope, 'Day'),
    label: 'a Day cleared over a date',
    repair: (scope) => enterDateSection(scope, 'Day', 15),
  },
  {
    corrupt: async (scope) => {
      await enterDateSection(scope, 'Month', 2)
      await enterDateSection(scope, 'Day', 31)
    },
    label: 'an impossible date over a date',
    repair: (scope) => enterDateSection(scope, 'Day', 15),
  },
  {
    corrupt: async (scope) => {
      for (const name of SECTIONS) await clearDateSection(scope, name)
      await enterDateSection(scope, 'Month', 2)
      await enterDateSection(scope, 'Day', 31)
      await enterDateSection(scope, 'Year', 2027)
    },
    label: 'an impossible date into an emptied field',
    repair: (scope) => enterDateSection(scope, 'Day', 15),
  },
  {
    corrupt: async (scope) => {
      await clearDateSection(scope, 'Year')
      await enterDateSection(scope, 'Year', 202)
    },
    label: 'a Year left at 202',
    repair: (scope) => enterDateSection(scope, 'Year', 2027),
  },
  {
    corrupt: (scope) => enterDateSection(scope, 'Year', 2100),
    label: 'a Year past 2099',
    repair: (scope) => enterDateSection(scope, 'Year', 2027),
  },
]
