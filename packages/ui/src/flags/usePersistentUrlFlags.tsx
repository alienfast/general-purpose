import { Logger } from '@alienfast/logger'
import queryString from 'query-string'
import { useMemo } from 'react'

import { type Flags, flagsStore } from './flagsStore.ts'

const log = Logger.get('usePersistentUrlFlags')

/**
 * This is intended to be only executed on the initial visit to a url via the index.
 */
export const usePersistentUrlFlags = () => {
  useMemo(() => {
    const parsed = queryString.parse(location.search)

    const flags: Flags = {}
    // doesn't iterate over symbols
    Object.getOwnPropertyNames(parsed).forEach((key) => {
      if (key.startsWith('flag_')) {
        const flagKey = key.replace('flag_', '')
        flags[flagKey] = parsed[key] as string

        // remove the parameter from browser location
        // replaceState(data: any, unused: string, url?: string | URL | null): void;
        window.history.replaceState(undefined, key, window.location.pathname)
      }
    })

    if (Object.keys(flags).length) {
      log.debug(`Storing flags from url`, flags)
      flagsStore.store(flags, true)
    } else {
      // I don't know the use case to clear flags yet, let's not do it for now
      // flagsStore.clear()
      // log.debug('No flags in, clearing the flag store', location.search)
      if (log.isDebugEnabled()) {
        log.debug('No flags in:', location)
      }
    }

    if (log.isDebugEnabled()) {
      log.debug('Stored flags: ', flagsStore.getFlags())
    }
  }, []) // location.search is global and will not trigger a re-render (because the entire window will change)
}
