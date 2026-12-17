/**
 * Set equality for a value-mode checkbox selection. final-form compares field values by reference and react-final-form builds a new array on
 * every toggle, so a selection returned to its initial members would otherwise read dirty. Members compare by SameValueZero (Set semantics),
 * and a missing selection (`undefined`/`null`) reads as empty.
 */
export function sameMembers(a: unknown, b: unknown): boolean {
  const aMembers = membersOf(a)
  const bMembers = membersOf(b)
  if (aMembers === undefined || bMembers === undefined) return a === b
  if (aMembers.size !== bMembers.size) return false
  for (const member of aMembers) {
    if (!bMembers.has(member)) return false
  }
  return true
}

const membersOf = (value: unknown): Set<unknown> | undefined => {
  if (value === undefined || value === null) return new Set()
  return Array.isArray(value) ? new Set(value) : undefined
}
