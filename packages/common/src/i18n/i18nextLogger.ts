import { Logger } from '@alienfast/logger'
import type { LoggerModule } from 'i18next'

const log = Logger.get('i18n')

// function toLogString(...args: any[]) {
//   //return `${String(args[0].replace('i18next: ', ''))} - ${args.slice(1).join(' ')}`
//   return [args[0], args.slice(1)]
// }

export const i18nextLogger: LoggerModule = {
  error: (...args: any[]) => log.error(args[0][0], ...args[0].slice(1)),
  log: (...args: any[]) => {
    if (log.isDebugEnabled()) {
      log.debug(args[0][0], ...args[0].slice(1))
    }
  },

  type: 'logger',
  warn: (...args: any[]) => log.warn(args[0][0], ...args[0].slice(1)),
}
