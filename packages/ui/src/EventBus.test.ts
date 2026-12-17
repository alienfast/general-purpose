import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { EventBus, type EventSubscription, eventBus } from './EventBus.tsx'

/**
 * Helper function to check that listeners receive the exact arguments passed to emit
 * mitt passes arguments exactly as emitted, without any padding
 */
function expectMittCall(mockFn: ReturnType<typeof vi.fn>, expectedArgs: unknown[]) {
  expect(mockFn).toHaveBeenCalledWith(...expectedArgs)
}

describe('EventBus', () => {
  let testEventBus: EventBus
  let subscriptions: EventSubscription[]

  beforeEach(() => {
    testEventBus = new EventBus()
    subscriptions = []
  })

  afterEach(() => {
    // Clean up all subscriptions
    subscriptions.forEach((subscription) => {
      subscription.remove()
    })
  })

  describe('subscribe() and emit() with argument propagation', () => {
    it('should properly propagate string arguments from emit to listener', () => {
      const listener = vi.fn()
      const subscription = testEventBus.subscribe('testEvent', listener)
      subscriptions.push(subscription)

      testEventBus.emit('testEvent', 'hello', 'world')

      expect(listener).toHaveBeenCalledTimes(1)
      // Multiple arguments should be passed as individual arguments
      expectMittCall(listener, ['hello', 'world'])
    })

    it('should properly propagate number arguments from emit to listener', () => {
      const listener = vi.fn()
      const subscription = testEventBus.subscribe('numberEvent', listener)
      subscriptions.push(subscription)

      testEventBus.emit('numberEvent', 42, 3.14, -100)

      expect(listener).toHaveBeenCalledTimes(1)
      // Multiple arguments should be passed as individual arguments
      expectMittCall(listener, [42, 3.14, -100])
    })

    it('should properly propagate object arguments from emit to listener', () => {
      const listener = vi.fn()
      const subscription = testEventBus.subscribe('objectEvent', listener)
      subscriptions.push(subscription)

      const testObject = { data: [1, 2, 3], id: 1, name: 'test' }
      const testArray = ['a', 'b', 'c']

      testEventBus.emit('objectEvent', testObject, testArray)

      expect(listener).toHaveBeenCalledTimes(1)
      // Multiple arguments should be passed as individual arguments
      expectMittCall(listener, [testObject, testArray])
    })

    it('should properly propagate mixed argument types from emit to listener', () => {
      const listener = vi.fn()
      const subscription = testEventBus.subscribe('mixedEvent', listener)
      subscriptions.push(subscription)

      const mixedArgs = ['string', 123, { prop: 'value' }, true, null]

      testEventBus.emit('mixedEvent', ...mixedArgs)

      expect(listener).toHaveBeenCalledTimes(1)
      expectMittCall(listener, mixedArgs)
    })

    it('should handle events with no arguments', () => {
      const listener = vi.fn()
      const subscription = testEventBus.subscribe('noArgsEvent', listener)
      subscriptions.push(subscription)

      testEventBus.emit('noArgsEvent')

      expect(listener).toHaveBeenCalledTimes(1)
      expectMittCall(listener, [])
    })

    it('should call multiple listeners for the same event with correct arguments', () => {
      const listener1 = vi.fn()
      const listener2 = vi.fn()
      const subscription1 = testEventBus.subscribe('multiEventTest', listener1)
      const subscription2 = testEventBus.subscribe('multiEventTest', listener2)
      subscriptions.push(subscription1, subscription2)

      testEventBus.emit('multiEventTest', 'arg1', 'arg2')

      // mitt properly handles multiple listeners, so both should receive arguments correctly
      expect(listener1).toHaveBeenCalledTimes(1)
      expect(listener2).toHaveBeenCalledTimes(1)
      expectMittCall(listener1, ['arg1', 'arg2'])
      expectMittCall(listener2, ['arg1', 'arg2'])
    })
  })

  describe('subscribeAll()', () => {
    it('should subscribe to multiple events and propagate arguments correctly', () => {
      const listener = vi.fn()
      const eventSubscriptions = testEventBus.subscribeAll(['event1', 'event2', 'event3'], listener)
      subscriptions.push(...eventSubscriptions)

      testEventBus.emit('event1', 'data1')
      testEventBus.emit('event2', 'data2', 42)
      testEventBus.emit('event3', { type: 'object' })

      expect(listener).toHaveBeenCalledTimes(3)
      expect(listener.mock.calls[0]).toEqual(['data1'])
      expect(listener.mock.calls[1]).toEqual(['data2', 42])
      expect(listener.mock.calls[2]).toEqual([{ type: 'object' }])
    })

    it('should return correct number of subscriptions', () => {
      const listener = vi.fn()
      const eventTypes = ['a', 'b', 'c', 'd']
      const eventSubscriptions = testEventBus.subscribeAll(eventTypes, listener)
      subscriptions.push(...eventSubscriptions)

      expect(eventSubscriptions).toHaveLength(eventTypes.length)
      eventSubscriptions.forEach((subscription) => {
        expect(subscription).toHaveProperty('remove')
        expect(typeof subscription.remove).toBe('function')
      })
    })
  })

  describe('EventSubscription.remove()', () => {
    it('should remove subscription and stop receiving events', () => {
      const listener = vi.fn()
      const subscription = testEventBus.subscribe('removeTest', listener)

      // Emit before removal - should be called
      testEventBus.emit('removeTest', 'before')
      expect(listener).toHaveBeenCalledTimes(1)

      // Remove subscription
      subscription.remove()

      // Emit after removal - should not be called
      testEventBus.emit('removeTest', 'after')
      expect(listener).toHaveBeenCalledTimes(1) // Still only called once
    })

    it('should remove only the specific subscription when multiple listeners exist', () => {
      const listener1 = vi.fn()
      const listener2 = vi.fn()
      const subscription1 = testEventBus.subscribe('multiRemoveTest', listener1)
      const subscription2 = testEventBus.subscribe('multiRemoveTest', listener2)
      subscriptions.push(subscription2) // Only keep subscription2 for cleanup

      // Both should receive the event
      testEventBus.emit('multiRemoveTest', 'test1')
      expect(listener1).toHaveBeenCalledTimes(1)
      expect(listener2).toHaveBeenCalledTimes(1)

      // Remove only subscription1
      subscription1.remove()

      // Only listener2 should receive the event
      testEventBus.emit('multiRemoveTest', 'test2')
      expect(listener1).toHaveBeenCalledTimes(1) // Still only called once
      expect(listener2).toHaveBeenCalledTimes(2) // Called twice
    })

    it('should handle removing subscription from subscribeAll correctly', () => {
      const listener = vi.fn()
      const eventSubscriptions = testEventBus.subscribeAll(['sub1', 'sub2'], listener)

      // Emit to both events - should be called twice
      testEventBus.emit('sub1', 'data1')
      testEventBus.emit('sub2', 'data2')
      expect(listener).toHaveBeenCalledTimes(2)

      // Remove first subscription only
      eventSubscriptions[0].remove()

      // Emit to both events - should only be called for sub2
      testEventBus.emit('sub1', 'data3')
      testEventBus.emit('sub2', 'data4')
      expect(listener).toHaveBeenCalledTimes(3) // Called once more for sub2 only

      // Clean up remaining subscription
      eventSubscriptions[1].remove()
    })
  })

  describe('emitDelayed()', () => {
    it('should emit event with arguments after specified delay', async () => {
      const listener = vi.fn()
      const subscription = testEventBus.subscribe('delayedEvent', listener)
      subscriptions.push(subscription)

      testEventBus.emitDelayed(10, 'delayedEvent', 'delayed', 'args')

      // Should not be called immediately
      expect(listener).not.toHaveBeenCalled()

      // Wait for the delay
      await new Promise((resolve) => setTimeout(resolve, 20))

      // Should now be called with correct arguments
      expect(listener).toHaveBeenCalledTimes(1)
      expectMittCall(listener, ['delayed', 'args'])
    })
  })

  describe('global eventBus instance', () => {
    it('should work with the global eventBus instance', () => {
      const listener = vi.fn()
      const subscription = eventBus.subscribe('globalTest', listener)

      eventBus.emit('globalTest', 'global', 'instance', 'test')

      expect(listener).toHaveBeenCalledTimes(1)
      expectMittCall(listener, ['global', 'instance', 'test'])

      // Clean up
      subscription.remove()
    })
  })

  describe('edge cases', () => {
    it('should handle complex nested objects as arguments', () => {
      const listener = vi.fn()
      const subscription = testEventBus.subscribe('complexEvent', listener)
      subscriptions.push(subscription)

      const complexObject = {
        metadata: { tags: ['test', 'complex', 'object'], timestamp: new Date() },
        user: {
          id: 123,
          profile: { name: 'Test User', preferences: { notifications: true, theme: 'dark' } },
        },
      }

      testEventBus.emit('complexEvent', complexObject, 'additional', 'args')

      expect(listener).toHaveBeenCalledTimes(1)
      expectMittCall(listener, [complexObject, 'additional', 'args'])
    })

    it('should handle function arguments', () => {
      const listener = vi.fn()
      const subscription = testEventBus.subscribe('functionEvent', listener)
      subscriptions.push(subscription)

      const testFunction = (x: number) => x * 2
      const arrowFunction = () => 'arrow'

      testEventBus.emit('functionEvent', testFunction, arrowFunction)

      expect(listener).toHaveBeenCalledTimes(1)
      expectMittCall(listener, [testFunction, arrowFunction])

      // Verify functions are actually callable
      const [receivedFunc1, receivedFunc2] = listener.mock.calls[0] as [
        typeof testFunction,
        typeof arrowFunction,
      ]
      expect(receivedFunc1(5)).toBe(10)
      expect(receivedFunc2()).toBe('arrow')
    })
  })

  describe('object payload with destructuring listeners', () => {
    it('should handle object argument destructuring with multiple listeners', () => {
      type ValueStoreListenerArg = { oldValue: string | null; newValue: string | null }

      const listener1 = vi.fn()
      const listener2 = vi.fn(({ newValue, oldValue }: ValueStoreListenerArg) => {
        expect(newValue).toBeDefined()
        expect(oldValue).toBeDefined()
      })

      const subscription1 = testEventBus.subscribe('valueStore', listener1)
      const subscription2 = testEventBus.subscribe('valueStore', listener2)
      subscriptions.push(subscription1, subscription2)

      const newValue = 'new-value-123'
      const oldValue = 'old-value-456'
      testEventBus.emit('valueStore', { newValue, oldValue })

      // Both listeners should receive the object correctly
      expect(listener1).toHaveBeenCalledTimes(1)
      expect(listener2).toHaveBeenCalledTimes(1)
      expectMittCall(listener1, [{ newValue, oldValue }])
      expectMittCall(listener2, [{ newValue, oldValue }])
    })
  })
})
