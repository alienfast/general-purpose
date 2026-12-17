import type { Log } from '@alienfast/logger'
import dayjs, { type Dayjs } from 'dayjs'
import { useCallback } from 'react'
import { DATE_ONLY_FORMAT, toDateOnly } from './toDateOnly.ts'

// type DayjsInput = dayjsNs.ConfigType

export const useDateFormatHelpers = <
  FieldValue extends Dayjs | string | null = Dayjs | null,
>(options: {
  log: Log
  /**
   * if true, form state holds the 'YYYY-MM-DD' calendar day instead of a Dayjs, so the submitted value is the day the
   * user picked at every UTC offset. A Dayjs reaches the wire through toISOString(), which shifts the day at any
   * positive offset. Opt-in: a date+time field truncated this way would lose its time component.
   */
  dateOnly?: boolean
  /**
   * if true, a null/undefined value will default to new Date()
   */
  defaultNow?: boolean
}) => {
  const { log, dateOnly, defaultNow } = options

  // Stable references required so callers can use these as useEffect/useMemo deps
  // without triggering spurious re-runs on every render.
  const parse = useCallback(
    (inputValue: string | FieldValue /* string | null */, _name: string): FieldValue => {
      let result: Dayjs | string | null = null
      if (dateOnly) {
        result = toDateOnly(inputValue)
      } else if (inputValue) {
        result = dayjs(inputValue)
      }
      log.debug('parse', inputValue, result)
      return result as FieldValue
    },
    [dateOnly, log],
  )

  const format = useCallback(
    (ffValueIn: FieldValue | string /* dayjs | null */, _name: string): string | null => {
      if (dateOnly) {
        // Mirrors the branch below: gate on the parsed Dayjs, not on ffValueIn's own truthiness, so an empty
        // string (react-final-form's getInputValue coerces a null field value to '' before calling format) lands
        // on the invalid-value branch instead of the no-value one and never triggers defaultNow.
        const value = ffValueIn === null || ffValueIn === undefined ? null : dayjs(ffValueIn)
        let dateOnlyResult: string | null = null
        if (value) {
          dateOnlyResult = value.isValid() ? value.format(DATE_ONLY_FORMAT) : null
        } else if (defaultNow) {
          dateOnlyResult = dayjs().format(DATE_ONLY_FORMAT)
        }
        log.debug('format', ffValueIn, dateOnlyResult)
        return dateOnlyResult
      }

      const value = (typeof ffValueIn === 'string' ? dayjs(ffValueIn) : ffValueIn) as Dayjs | null
      let result: string | null = null
      if (value) {
        result = value.isValid() ? value.toISOString() : null
      } else if (defaultNow) {
        result = dayjs().toISOString()
      }
      log.debug('format', value, result)
      return result
    },
    [dateOnly, defaultNow, log],
  )

  // DateText's MuiDateField is controlled with a Dayjs while form state holds the dateOnly string, so under
  // `dateOnly` the display conversion is no longer `parse`'s inverse and has to be its own helper.
  const toDayjs = useCallback(
    (inputValue: string | FieldValue): Dayjs | null => {
      const result = inputValue ? dayjs(inputValue) : null
      log.debug('toDayjs', inputValue, result)
      return result
    },
    [log],
  )

  return { format, parse, toDayjs }
}
