import { Logger } from '@alienfast/logger'

import { type EventSubscription, eventBus } from '../EventBus.tsx'

export type Flags = Record<string, string>

const log = Logger.get('FlagsStore')
const STORAGE_KEY = 'flagsStore'

export interface FlagsStoreListenerArg {
  oldValue: string | null
  newValue: string | null
}

export type FlagsStoreListener = (event: FlagsStoreListenerArg) => void

class FlagsStore {
  private flags: Flags = {}
  private initialized = false

  private ensureInitialized() {
    if (this.initialized || typeof window === 'undefined') return
    this.initialized = true
    window.addEventListener<'storage'>('storage', this.storeChangedExternally)
    this.store(parseFlags(localStorage.getItem(STORAGE_KEY)))
  }

  public getFlags() {
    this.ensureInitialized()
    return this.flags
  }

  public subscribe(listener: FlagsStoreListener): EventSubscription {
    this.ensureInitialized()
    return eventBus.subscribe(STORAGE_KEY, listener)
  }

  public unsubscribe(eventSubscription: EventSubscription) {
    eventBus.unsubscribe(eventSubscription)
  }

  /**
   * On store, update storage, update cache, and fire event
   */
  public store(flags: Flags | undefined, avoidChangeNotification = false) {
    log.debug('store:', flags)
    updateStore(flags)
    this.updateCacheAndEmit(flags, avoidChangeNotification)
  }

  public clear(avoidChangeNotification = false) {
    log.debug('clear')
    this.store(undefined, avoidChangeNotification) // use store to have one public access to change state
  }

  /**
   * When the flags are stored or changed on another tab, listen for that event and update the cache as appropriate.
   */
  private storeChangedExternally = (event: StorageEvent) => {
    const { key, newValue } = event
    if (key !== STORAGE_KEY) {
      return
    }

    log.debug('storeChangedExternally', event)

    // On external change, parse, update cache and fire event
    this.updateCacheAndEmit(parseFlags(newValue))
  }

  private updateCacheAndEmit(newFlags: Flags = {}, avoidChangeNotification = false) {
    log.debug('updateCache', newFlags)
    const oldFlags = this.flags
    this.flags = newFlags
    if (avoidChangeNotification) {
      log.info('Explicitly skipping change event notification') // for a caller that is itself the change and must not hear it back
    } else {
      eventBus.emit(STORAGE_KEY, { newFlags, oldFlags })
    }
  }
}

//
// keep these external to ensure we are not mixing state
//

/**
 * Parse flags from local storage
 */
const parseFlags = (stored: string | null): Flags => {
  if (!stored) {
    return {} as Flags
  }
  return JSON.parse(stored) as Flags
}

/**
 * Update local storage
 */
const updateStore = (flags: Flags | undefined) => {
  if (typeof window === 'undefined') return
  log.debug('updateStore', flags)

  if (flags === undefined) {
    log.debug('No flags provided - removingItem')
    localStorage.removeItem(STORAGE_KEY)
  } else {
    log.debug('Storing flags')
    localStorage.setItem(STORAGE_KEY, JSON.stringify(flags))
  }
}

// singleton
export const flagsStore = new FlagsStore()
