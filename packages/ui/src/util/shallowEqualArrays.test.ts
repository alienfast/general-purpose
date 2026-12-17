import { describe, expect, it } from 'vitest'

import { shallowEqualArrays } from './shallowEqualArrays.ts'

const arr = [1, 2, 3]
const obj1 = { game: 'chess' }
const obj2 = { company: 'facebook' }
const obj3 = { technology: 'react' }
const tests = [
  { arrA: arr, arrB: arr, result: true, should: 'return true when arrays are ===' },
  { arrA: [], arrB: [], result: true, should: 'return true when both arrays are empty' },
  {
    arrA: [1, 2, 3],
    arrB: [1, 2],
    result: false,
    should: 'return false when arrays do not have the same amount of elements',
  },
  {
    arrA: [obj1, obj2, obj3],
    arrB: [obj1, obj2, { technology: 'react' }],
    result: false,
    should: 'return false if there are corresponding elements which are not ===',
  },
  {
    arrA: [obj1, obj2, obj3],
    arrB: [obj1, obj2, obj3],
    result: true,
    should: 'return true if all corresponding elements are ===',
  },
]

describe('shallowEqualArrays', () => {
  tests.forEach((test) => {
    it.concurrent(`should ${test.should}`, () => {
      expect(shallowEqualArrays(test.arrA, test.arrB)).toBe(test.result)
    })
  })
})
