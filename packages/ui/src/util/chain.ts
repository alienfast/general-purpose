import { createChainedFunction } from '@mui/material'

/**
 * Safe chained function
 *
 * Will only create a new function if needed,
 * otherwise will pass back existing functions or null.
 *
 * This only exists to ease the null | undefined args that may be passed in (that already work)
 *
 * @param {function} functions to chain
 * @returns {function|null}
 */
export function chain<Args extends any[], This>(
  ...funcs: Array<((this: This, ...args: Args) => any) | null | undefined>
): (this: This, ...args: Args) => void {
  return createChainedFunction(...(funcs as any))
}
