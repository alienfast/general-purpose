export function assertExists<T>(value: T | null | undefined, name: string): asserts value is T {
  if (value == null) {
    throw new Error(`Value for ${name} is unexpectedly null or undefined`)
  }
}

export function isDefined<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined
}

export function isDefinedString(value: string | null | undefined): value is string {
  return value !== null && value !== undefined
}

/**
 * Extract unique primitive values (strings, numbers) from an array using a mapper function.
 * Uses Set for deduplication, so only works with primitive values.
 */
export function uniquePrimitives<T, U extends string | number>(
  items: T[],
  mapper: (item: T) => U | null | undefined,
): U[] {
  return Array.from(new Set(items.map(mapper).filter(isDefined)))
}

/**
 * Extract unique items from an array, preserving reference equality for objects.
 * Uses indexOf for deduplication, keeping the first occurrence of each unique reference.
 */
export function uniqueByReference<T>(items: (T | null | undefined)[]): T[] {
  return items.filter(
    (value, index, self): value is T => value != null && self.indexOf(value) === index,
  )
}
