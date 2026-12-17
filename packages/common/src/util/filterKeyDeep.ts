import { cloneDeep } from 'lodash-es'

/**
 * Will remove any unwanted key - in place! unless otherwise indicated
 */
export function filterKeyDeep(oo: any, keys: string[] = [], inPlace = true): object {
  let result = oo
  if (!inPlace) {
    result = cloneDeep(oo)
  }

  for (const propKey in result) {
    // biome-ignore lint/suspicious/noPrototypeBuiltins: Object.hasOwn not available in TypeScript target
    if (!Object.prototype.hasOwnProperty.call(result, propKey)) {
      continue
    }
    const value = result[propKey]
    if (keys.includes(propKey)) {
      delete result[propKey]
    } else if (typeof value === 'object') {
      filterKeyDeep(value, keys)
    }
  }
  return result
}
