/**
 * Tells a date field the user EMPTIED apart from one holding an entry that is not a date, so the second can be refused instead of saved as null.
 *
 * MUI X reports a half-erased date (day deleted, month and year kept) with the same `onChange(null)` as a deliberate full clear, and an impossible date
 * (02/31/2027) or a year it rejects (a mid-typing `0202`) as a value the form either collapses to null or stores as a date. Only the field's sections
 * tell the cases apart, and `fieldRef.getSections()` is current at blur but lags one commit inside `onChange`.
 *
 * So the verdict is computed only at `evaluate()` — on blur and in the field's `beforeSubmit` (which Enter reaches without a blur) — and `track()` can
 * only clear it, the moment MUI reports a complete acceptable date. Computing it while the user types would flag every partial entry and reset the
 * sections being typed into; this is also why the verdict never blocks `onChange` (see `useHandleDateChange`). It is deliberately not form state: what the
 * form holds stays exactly what it was (emptied -> null, impossible dateOnly -> null).
 *
 * Only an entry that is not a date counts: partly filled, `invalidDate`, or a year outside MUI's default 1900-2099 range (`minDate`/`maxDate` there). Every
 * other MUI code is a restriction the site chose (`disableFuture`, `disablePast`, `shouldDisable*`, time rules, a narrower `minDate`/`maxDate`) and belongs
 * to the site's schema.
 */

import { useEventCallback } from '@mui/material'
import type { FieldRef } from '@mui/x-date-pickers'
import dayjs, { type Dayjs } from 'dayjs'
import { type RefObject, useContext, useEffect, useEffectEvent, useMemo, useRef } from 'react'
import { useForm } from 'react-final-form'
import { FormContext } from '../FormContext.ts'
import type { RevalidateEntry } from '../mutators.ts'
import type { FieldEntryCheck } from '../pickUseFieldConfig.ts'

/** The years MUI X validates against when a site sets no `minDate`/`maxDate` (1900-01-01 to 2099-12-31). */
const DEFAULT_MIN_YEAR = 1900
const DEFAULT_MAX_YEAR = 2099

interface EntrySection {
  value: string
}

/**
 * Whether MUI rejected a complete entry as not being a date. `minDate`/`maxDate` only when the date is outside MUI's default range: the same codes also
 * report a site's own narrower range, which stays with the site's schema.
 */
const rejectsEntry = (date: Dayjs | null, error: string | null): boolean => {
  if (error === 'invalidDate') return true
  if (error === 'minDate' || error === 'maxDate') {
    if (!date?.isValid()) return false
    const year = date.year()
    return year < DEFAULT_MIN_YEAR || year > DEFAULT_MAX_YEAR
  }
  return false
}

/** True for an entry the user would have to fix: some sections but not all filled, or all filled and MUI rejects the date. */
const isUnacceptable = (
  sections: readonly EntrySection[],
  date: Dayjs | null,
  error: string | null,
): boolean => {
  const filled = sections.filter((section) => section.value !== '').length
  if (filled === 0) return false
  if (filled < sections.length) return true
  return rejectsEntry(date, error)
}

const validDayjs = (value: Dayjs | string | null | undefined): Dayjs | null => {
  if (value === null || value === undefined || value === '') return null
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed : null
}

/** Whether two values name the same instant, an invalid or empty one counting as none. */
const sameDate = (
  a: Dayjs | string | null | undefined,
  b: Dayjs | string | null | undefined,
): boolean => {
  const left = validDayjs(a)
  const right = validDayjs(b)
  if (!left || !right) return left === right
  return left.valueOf() === right.valueOf()
}

export interface DateEntry {
  /** Its functions read the entry through refs, so the object is stable for the life of the field. */
  entryCheck: FieldEntryCheck
  /** Recomputes the verdict from the sections; re-runs validation when it changed. Call on the text field's blur, before final-form's own blur. */
  evaluate: () => void
  /** Pass to the MUI field as `fieldRef` (DateField) or `slotProps.field.fieldRef` (pickers). */
  fieldRef: RefObject<FieldRef<Dayjs | null> | null>
  /** Empties the sections still showing a partial entry. For a model that cleared the value: nothing else removes what a null over a null leaves on screen. */
  clearSections: () => void
  /** Forget the verdict and MUI's last error: the value was replaced from outside the field. */
  reset: () => void
  /** Call with every `onChange` result, before handing it to the form. */
  track: (date: Dayjs | null, context: { validationError: string | null }) => void
  /** Whether `value` is the date last handed to `track`, i.e. the field's own write rather than a model-driven one. */
  isOwnWrite: (value: Dayjs | string | null | undefined) => boolean
}

export const useDateEntry = (name: string): DateEntry => {
  const { t } = useContext(FormContext)
  const form = useForm()

  const fieldRef = useRef<FieldRef<Dayjs | null>>(null)
  const unacceptable = useRef(false)
  const lastError = useRef<string | null>(null)
  const tracked = useRef<Dayjs | null | undefined>(undefined)
  // Stable, and reads the latest `t`: a Form can be re-rendered with another one.
  const translate = useEventCallback(() => t('invalidDate'))

  return useMemo<DateEntry>(() => {
    const revalidateEntry: RevalidateEntry | undefined = form.mutators.revalidateEntry
    if (!revalidateEntry) {
      throw new Error(
        'A date field needs the revalidateEntry mutator: render it inside a @alienfast/form <Form>, and create a `form` passed to <Form> with `mutators: { revalidateEntry }` from @alienfast/form/mutators.',
      )
    }
    // The verdict flips at blur or submit, when no value changes, and final-form never re-validates for that on its own.
    const revalidate = () => revalidateEntry(name)

    const evaluate = () => {
      const sections = fieldRef.current?.getSections()
      // Unmounted, or before the field first mounts: nothing to judge.
      if (!sections) return
      const next = isUnacceptable(sections, tracked.current ?? null, lastError.current)
      if (next === unacceptable.current) return
      unacceptable.current = next
      revalidate()
    }

    return {
      clearSections: () => {
        const sections = fieldRef.current?.getSections()
        if (sections?.some((section) => section.value !== '')) fieldRef.current?.clearValue()
      },
      entryCheck: {
        beforeSubmit: evaluate,
        error: () => (unacceptable.current ? translate() : undefined),
      },
      evaluate,
      fieldRef,
      isOwnWrite: (value) => sameDate(tracked.current, value),
      reset: () => {
        const wasUnacceptable = unacceptable.current
        unacceptable.current = false
        lastError.current = null
        // The replacing value's own validation ran against the old verdict, so an error it left showing has to be recomputed.
        if (wasUnacceptable) revalidate()
      },
      track: (date, context) => {
        tracked.current = date
        lastError.current = context.validationError
        // Clear only: setting it here would flag every partial entry the moment it is typed.
        if (date?.isValid() && !rejectsEntry(date, context.validationError)) {
          unacceptable.current = false
        }
      },
    }
  }, [form, name, translate])
}

/**
 * Resets the entry when the form's value or initial value changes without `track` having produced it: a form reset or initialize, an external
 * `form.change`, a refetched model. `initial` is compared too because a model that clears to null leaves the form value null across the change.
 *
 * `displayed` is what the field is controlled with. A partial entry (a cleared Day over a null value) is not that value, so a reset that leaves the display
 * null hands MUI nothing new and the entry stays on screen unflagged; the sections are emptied here. A non-null display is replaced by the reset's own render.
 */
export const useDateEntryModelSync = (
  entry: DateEntry,
  model: {
    displayed: Dayjs | null
    initial: Dayjs | string | null | undefined
    value: Dayjs | string | null | undefined
  },
): void => {
  const { displayed, initial, value } = model
  const lastInitial = useRef(initial)
  const isDisplayEmpty = useEffectEvent(() => displayed === null)

  useEffect(() => {
    const initialMoved = !sameDate(lastInitial.current, initial)
    lastInitial.current = initial
    if (!initialMoved && entry.isOwnWrite(value)) return
    entry.reset()
    if (isDisplayEmpty()) entry.clearSections()
  }, [entry, initial, value])
}
