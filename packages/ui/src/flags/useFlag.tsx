import { useMemo } from 'react'

import { flagsStore } from './flagsStore.ts'

/**
 * Use a flag that was passed in via the url.
 *
 * e.g. https://example.com?flag_foo=bar
 *      const foo = useFlag('foo') // foo === 'bar'
 */
export const useFlag = (key: string) => {
  return useMemo(() => {
    return flagsStore.getFlags()[key]
  }, [key])
}
