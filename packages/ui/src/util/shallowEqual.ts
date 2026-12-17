/**
 * Performs equality by iterating through keys on an object and returning false
 * when any key has values which are not strictly equal between the arguments.
 * Returns true when the values of all keys are strictly equal.
 */
export function shallowEqual<A extends object, B extends object>(objA: A, objB: B) {
  if (Object.is(objA, objB)) {
    return true
  }

  if (typeof objA !== 'object' || objA === null || typeof objB !== 'object' || objB === null) {
    return false
  }

  const keysA = Object.keys(objA)
  const keysB = Object.keys(objB)

  if (keysA.length !== keysB.length) {
    return false
  }

  // Test for A's keys different from B.
  for (const aKey of keysA) {
    const aValue = (objA as any)[aKey]
    const bValue = (objB as any)[aKey]
    if (!Object.hasOwn(objB, aKey) || !Object.is(aValue, bValue)) {
      return false
    }
  }

  return true
}
