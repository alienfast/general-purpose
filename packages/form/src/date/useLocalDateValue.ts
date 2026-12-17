/**
 * Holds the value a MUI X date component is controlled by, decoupled from the form state it writes to.
 *
 * Both date components write committed edits into form state, which re-renders and hands a fresh controlled value
 * straight back. MUI X compares that value by identity, so passing the echo through resets the section accumulation
 * the user is part-way through — and an intermediate that is not yet a real date arrives back as null, because
 * `parse` collapses an invalid Dayjs. Two measured sequences reach that state through ordinary typing: retyping a
 * month over a seeded 31st passes through September 31 (`'2027-08-31'` then `09152026` submitted blank before this
 * hook existed), and retyping a year under dateOnly runs `'2026-06-27'` -> null -> `'0202-06-27'` -> `'2025-06-27'`.
 * Those nulls have to survive, so the echo has to be distinguishable from a genuine external clear.
 *
 * `markSelfWrite` stamps the day about to be written, immediately before writing it. The wrapper object keeps
 * "nothing pending" distinct from "we wrote a null", which is the distinction the first clause draws.
 */
import type { Dayjs } from 'dayjs'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toDateOnly } from './toDateOnly.ts'

export const useLocalDateValue = <FieldValue extends Dayjs | string | null>(options: {
  /**
   * The day the model names, not the model's identity: with dateOnly off `meta.initial` is a fresh Dayjs on every
   * parent render, so an identity-keyed dep would re-run the effect mid-entry and blank the field.
   */
  initial: Dayjs | string | null | undefined
  toDayjs: (value: FieldValue) => Dayjs | null
  value: FieldValue
}) => {
  const { initial, toDayjs, value } = options

  const [localValue, setLocalValue] = useState<Dayjs | null>(() => toDayjs(value))
  // The last day we wrote, kept indefinitely rather than consumed by the next effect run. Consuming it made the
  // comparison depend on effect ordering, and the losing order re-broke the field this hook exists to fix: with no
  // stamp left, `undefined === null` is false, the `value !== null` clause below cannot fire on a null, and the
  // effect falls through to `toDayjs(null)` — blanking a field the user is still typing into. Idempotent means the
  // answer no longer depends on how many times the effect runs between two keystrokes.
  const lastWrittenDay = useRef<string | null>(null)

  const markSelfWrite = useCallback((date: Dayjs | null) => {
    lastWrittenDay.current = toDateOnly(date)
  }, [])

  const initialDay = toDateOnly(initial)
  const lastInitialDay = useRef(initialDay)

  useEffect(() => {
    // Resync on a model-driven change only. Our own write echoes straight back through form state, and re-deriving a
    // Dayjs from that echo hands MUI X a value it is not already holding, which resets its section state. The echo is
    // keyed to the calendar day, so with dateOnly off — where `value` is the ISO instant — a non-null echo never
    // matches, and this clause only ever suppresses the null/null pair there.
    //
    // `value` alone cannot trigger the clear: MUI reports an out-of-range day as an invalid Dayjs, the write forwards
    // it, and parse collapses it to null — so form state is already null when the model clears, and final-form's
    // `change` returns early on an equal value. The day the model names is the signal that survives that, and
    // `value !== null` is what stops the stale invalid display from matching the incoming null and pinning itself.
    const modelReset = lastInitialDay.current !== initialDay
    lastInitialDay.current = initialDay
    setLocalValue((prev) => {
      if (!modelReset && lastWrittenDay.current === value) return prev
      if (value !== null && toDateOnly(prev) === value) return prev
      return toDayjs(value)
    })
  }, [initialDay, value, toDayjs])

  return { localValue, markSelfWrite, setLocalValue }
}
