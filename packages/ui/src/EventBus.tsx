import { Logger } from '@alienfast/logger'
import mitt, { type Emitter } from 'mitt'

const log = Logger.get('EventBus')

export type EventKeyTypes = string // | number | symbol

// biome-ignore lint/suspicious/noConfusingVoidType: it makes sense?
export type Listener = (...args: any[]) => Promise<any> | void
export type DefaultEventMap = {
  [event in EventKeyTypes]: Listener
} & {
  /**
   * __proto__ key not allowed due to implementation
   * add prefix, if you want to use this keyword
   */
  __proto__?: never
}

export interface EventSubscription {
  remove(): void
}

/**
 * EventSubscribed represents a subscription to a particular event. It can
 * remove its own subscription.
 */
class EventSubscribed<
  EventMap extends DefaultEventMap = DefaultEventMap,
  EventKey extends keyof EventMap = EventKeyTypes,
  Listener extends EventMap[EventKey] = EventMap[EventKey],
> implements EventSubscription
{
  /**
   * @param emitter the event emitter that controls this subscription
   * @param eventKey the event key to subscribe to
   * @param listener the listener function to call when the event is emitted
   */
  constructor(
    private emitter: Emitter<EventMap>,
    private eventKey: EventKey,
    private listener: Listener,
  ) {}

  /**
   * Removes this subscription from the subscriber that controls it.
   */
  public remove() {
    this.emitter.off(this.eventKey, this.listener as any)
  }
}

// DO not instantiate directly, instead access this from the context provided by ConfigProvider
export class EventBus<
  EventMap extends DefaultEventMap = DefaultEventMap,
  EventKey extends keyof EventMap = EventKeyTypes,
  Listener extends EventMap[EventKey] = EventMap[EventKey],
> {
  public emitter: Emitter<EventMap> = mitt<EventMap>()
  public declarationTypes: string[] = []
  public eventValues: { [key: string]: string } = {}

  /**
   * Usage:
   *   let subscriptions = eventBus.subscribe(['event', 'secondEvent'], listener)
   *   subscriptions.map((subscription) => subscription.remove())
   *
   * @param eventTypes
   * @param listener
   * @return eventSubscriptions
   */
  public subscribeAll(eventTypes: EventKey[], listener: Listener): EventSubscription[] {
    const subscriptions: EventSubscription[] = []
    for (const e of eventTypes) {
      subscriptions.push(this.subscribe(e, listener))
    }
    return subscriptions
  }

  /**
   * Usage:
   *   let subscription = eventBus.subscribe('event', listener);
   *   subscription.remove();
   *
   * @param eventKey
   * @param listener
   * @return eventSubscription
   */
  public subscribe(eventKey: EventKey, listener: Listener): EventSubscription {
    // Create a wrapper function that handles multiple arguments properly
    // We check for our special wrapper object to distinguish multiple args from single args
    const wrappedListener = (data: any) => {
      if (data === undefined) {
        // No arguments case
        ;(listener as any)()
      } else if (data && typeof data === 'object' && data.__eventBusMultipleArgs === true) {
        // Multiple arguments case - spread the args array
        ;(listener as any)(...data.args)
      } else {
        // Single argument case - pass directly
        ;(listener as any)(data)
      }
    }

    this.emitter.on(eventKey, wrappedListener as any)
    return new EventSubscribed<EventMap, EventKey, Listener>(
      this.emitter,
      eventKey,
      wrappedListener as any,
    )
  }

  public unsubscribeAll(subscriptions: EventSubscription[]): void {
    subscriptions.map((subscription) => subscription.remove())
  }

  public unsubscribe(subscription: EventSubscription): void {
    subscription.remove()
  }

  /**
   * Emit on a timeout - delayed queue - usually to deal with page changes etc
   */
  public emitDelayed(delay: number, eventKey: EventKey, ...args: Parameters<EventMap[EventKey]>) {
    setTimeout(() => this.emit(eventKey, ...args), delay)
  }

  /**
   * Emits an event of the given type with the given data. All handlers of that
   * particular type will be notified.
   *
   * @param eventKey - Name of the event to emit
   * @param args - Arguments to be passed to each registered listener
   *
   * @example
   *   emitter.addListener('someEvent', function(message) {
   *     console.log(message);
   *   });
   *
   *   emitter.emit('someEvent', 'abc'); // logs 'abc'
   */
  public emit(eventKey: EventKey, ...args: Parameters<EventMap[EventKey]>) {
    if (process.env.NODE_ENV !== 'production') {
      log.debug('emit', eventKey, args)
    }
    // mitt's emit only accepts a single event data parameter
    // We use a special wrapper format to distinguish between single args and multiple args
    if (args.length === 0) {
      ;(this.emitter as any).emit(eventKey, undefined)
    } else if (args.length === 1) {
      ;(this.emitter as any).emit(eventKey, args[0])
    } else {
      // For multiple arguments, we wrap them in a special object that our listener can detect
      ;(this.emitter as any).emit(eventKey, { __eventBusMultipleArgs: true, args })
    }
  }
}

// A module-level singleton, not a `globalThis` property: a global would need a type declaration visible to every project that imports this module.
export const eventBus = new EventBus()
