import type { Log } from '@alienfast/logger'

import { shallowEqual } from './shallowEqual.ts'
import { shallowEqualDebug } from './shallowEqualDebug.ts'

/**
 * For use with hooks, and specifically memo(Fn, Performance.propsAreEqual(log))
 */
export function propsAreEqual(log: Log) {
  return <T>(prevProps: Readonly<T>, nextProps: Readonly<T>): boolean => {
    // regardless of debug or not, always provide the same answer in dev or production
    const propsEqual = shallowEqual(prevProps, nextProps)

    // for debugging, provide more info
    if (process.env.NODE_ENV !== 'production') {
      if (log.isDebugEnabled()) {
        if (propsEqual) {
          log.debug('[propsAreEqual] no change')
        } else {
          const dirty: string[] = []
          shallowEqualDebug(dirty, 'props', prevProps, nextProps)
          log.debug('[propsAreEqual] changed!!', dirty.join(', '))
        }
      }
    }

    return propsEqual
  }
}
