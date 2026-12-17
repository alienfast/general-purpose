// @vitest-environment jsdom

/**
 * Pins what `stopWhenDetached` exists for: a per-key `userEvent` call whose element has left the document rejects before its next key, so a timed-out play
 * cannot keep typing into the next story's focused input. A synchronous throw from `advanceTimers` would reject only the wait after the one already running
 * and let that key through, which is why the leak is counted in characters rather than asserted as a rejection alone.
 *
 * Drives the copy of user-event bundled in `storybook/test`, the one plays import.
 */
import { userEvent } from 'storybook/test'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { stopWhenDetached } from './stopWhenDetached.ts'

const TEXT = 'abcdefgh'
const DELAY = 40

const addInput = () => {
  const input = document.createElement('input')
  document.body.append(input)
  return input
}

// The file's first user-event call pays a one-time cold start that, under load, can approach a case's timeout on its own; pay it here, outside the cases.
beforeAll(async () => {
  const input = addInput()
  await userEvent.type(input, 'a', stopWhenDetached(input))
  document.body.replaceChildren()
})

afterEach(() => {
  document.body.replaceChildren()
})

describe('stopWhenDetached', () => {
  it.each([DELAY, 0])(
    'with delay %i, rejects before the next key once the element is detached and types nothing into the element focused next',
    async (delay) => {
      const detaching = addInput()
      const next = addInput()
      let valueAtDetach: string | undefined
      detaching.addEventListener('input', () => {
        if (valueAtDetach !== undefined) return
        valueAtDetach = detaching.value
        // Detach while the wait for the next key is running: detaching before it starts would also be caught by a synchronous check, which this must not pass.
        setTimeout(() => {
          detaching.remove()
          next.focus()
        })
      })

      await expect(
        userEvent.type(detaching, TEXT, { delay, ...stopWhenDetached(detaching) }),
      ).rejects.toThrow(/left the document/)
      await new Promise((resolve) => setTimeout(resolve, DELAY * 3))

      expect(valueAtDetach).toBe('a')
      expect(detaching.value).toBe('a')
      expect(next.value).toBe('')
    },
  )

  it('types the whole text when the element stays connected', async () => {
    const input = addInput()

    await userEvent.type(input, TEXT, { delay: DELAY, ...stopWhenDetached(input) })

    expect(input.value).toBe(TEXT)
  })
})
