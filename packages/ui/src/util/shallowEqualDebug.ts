/*
 ---------------------------------------------------------------------------------------
 Below is a copy of shallowEqual, instrumented to aid in finding differences more easily
 */

import { shallowEqual } from './shallowEqual.ts'

/**
 * Performs equality by iterating through keys on an object and returning false
 * when any key has values which are not strictly equal between the arguments.
 * Returns true when the values of all keys are strictly equal.
 */
export function shallowEqualDebug<A extends object, B extends object>(
  dirty: string[],
  name: string,
  objA: A,
  objB: B,
): boolean {
  // always return the known-good result
  const result = shallowEqual(objA, objB)
  if (result) {
    return result
  }

  // dig up the details of the changes below here.
  let msg = ''
  if (!result) {
    msg += name
  }

  if (Object.is(objA, objB)) {
    msg += ' (=== diff)'
    dirty.push(msg)
    return result
  }

  if (typeof objA !== 'object' || objA === null || typeof objB !== 'object' || objB === null) {
    msg += ' (null diff)'
    dirty.push(msg)
    return result
  }

  const keysA = Object.keys(objA)
  const keysB = Object.keys(objB)

  if (keysA.length !== keysB.length) {
    msg += ' (key length diff)'
    dirty.push(msg)
    return result
  }

  // Test for A's keys different from B.
  const diffKeys = []
  for (const aKey of keysA) {
    const aValue = (objA as any)[aKey]
    const bValue = (objB as any)[aKey]

    if (!Object.hasOwn(objB, aKey) || !Object.is(aValue, bValue)) {
      diffKeys.push(aKey)
    }
  }

  msg += ` ([${diffKeys.join(', ')}] are diff)`

  dirty.push(msg)
  return result
}
