type FieldValue = number | null

export const IntegerValue = {
  /**
   * Format the FormState value for use in the component
   *
   * NOTE: final form `get value` code calls format with the string value on initial population.
   *  This is against the types, but we need to handle it here.
   */
  format: (value: FieldValue /* number | null */, name: string): string | null => {
    if (value === undefined || value === null) {
      return ''
    }
    // Handle Final Form anomaly where string values are passed to format on initial population
    if (typeof value === 'string') {
      // Return '' for empty strings to match new items
      if (value === '') {
        return ''
      }
      const parsed = parseInt(value, 10)
      // Check if the entire string is a valid integer (not just starts with digits)
      if (Number.isNaN(parsed) || parsed.toString() !== value) {
        throw new Error(
          `The value provided for field ${name} was a non-numeric string "${value}" - expected number or numeric string.`,
        )
      }
      return value // Return the string as-is if it's a valid numeric string
    }
    // for helping cleanup code that uses unnecessary toString()
    if (typeof value !== 'number') {
      throw new Error(
        `The value provided for field ${name} was a ${typeof value} - expected number.` +
          `  Reminder: remove unnecessary toString() calls wen using IntegerValue.`,
      )
    }
    return value.toString()
  },
  /**
   * Parse the input value for the FormState values
   */
  parse: (value: string | null, _name: string): FieldValue => {
    if (!value) {
      return null // ff anomaly ?
    }

    return parseInt(value as unknown as string, 10)
  },
}
