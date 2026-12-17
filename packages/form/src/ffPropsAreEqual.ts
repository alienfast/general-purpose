import type { Log } from '@alienfast/logger'
import { shallowEqual } from '@alienfast/ui/util/shallowEqual'
import { shallowEqualDebug } from '@alienfast/ui/util/shallowEqualDebug'

/**
 * Comparison function for final form elements usable as the second argument in memo()
 *
 * @param log
 * @returns
 */
export function ffPropsAreEqual<P extends { value?: any; name: string }>(log: Log) {
  return (prevProps: Readonly<P>, nextProps: Readonly<P>): boolean => {
    // get out quickly on value change
    if (prevProps.value !== nextProps.value) {
      if (process.env.NODE_ENV !== 'production') {
        if (log.isDebugEnabled()) {
          log.debug(
            `[${prevProps.name}] value differs new:`,
            nextProps.value,
            'old:',
            prevProps.value,
          )
        }
      }
      return false
    }

    // all props
    // regardless of debug or not, always provide the same answer in dev or production
    const propsEqual = shallowEqual(prevProps, nextProps)
    if (process.env.NODE_ENV !== 'production') {
      if (log.isDebugEnabled()) {
        if (propsEqual) {
          const dirty: string[] = []
          shallowEqualDebug(dirty, 'props', prevProps, nextProps)
          log.debug(`[${prevProps.name}] props changed`, dirty.join(', '))
        } else {
          log.debug(`[${prevProps.name}] no change`)
        }
      }
    }
    return propsEqual
  }
}
