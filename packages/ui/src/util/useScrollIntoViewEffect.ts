import { Logger } from '@alienfast/logger'
import { useEffect } from 'react'

const log = Logger.get('useScrollIntoViewEffect')
/**
 *
 * @param id
 * @param offset
 * @param timeout - how long to wait before attempting to find node
 * @param callback
 */
export const useScrollIntoViewEffect = (
  id: string | undefined,
  timeout: number,
  callback?: () => void,
) => {
  useEffect(() => {
    if (id) {
      setTimeout(() => {
        const element = document.getElementById(id)
        log.debug('scrolling to id:', id, element)
        if (element) {
          element.scrollIntoView({ behavior: 'smooth' })
        }
        if (callback) {
          callback()
        }
      }, timeout)
    }
  })
}
