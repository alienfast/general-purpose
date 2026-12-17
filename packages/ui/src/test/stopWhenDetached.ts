/**
 * `advanceTimers` for a per-key `userEvent` call (`type`, `keyboard`) that rejects the call once `element` has left the document, before the key it was
 * waiting to send. Vitest timing a story out does not stop that story's play, and each key still to come goes to whichever element holds focus by then: the
 * next story's input.
 *
 * user-event starts `advanceTimers(delay)` beside its own `delay` timer and sends the key once both settle, so a synchronous throw would reject only the wait
 * after the one already running and let that key through. This one settles when the delay ends and rejects then if `element` is gone. user-event also waits
 * once after the last key, so `element` must outlive the whole call: pass an element rooted at the play's story, `canvasElement` when in doubt or when the key
 * removes its own element, never one found through `screen` or `document` (after a timeout it resolves to the next story's element). It cannot be combined
 * with a fake-timer `advanceTimers`; whichever is spread last wins.
 *
 * Spread it into the call's options: `userEvent.type(input, text, { delay: 50, ...stopWhenDetached(canvasElement) })`. The rule is in
 * .claude/rules/storybook.md (Per-key typing passes `stopWhenDetached`).
 */
export const stopWhenDetached = (
  element: Element,
): { advanceTimers: (delay: number) => Promise<void> } => ({
  advanceTimers: (delay: number) =>
    new Promise<void>((resolve, reject) => {
      setTimeout(() => {
        if (element.isConnected) resolve()
        else
          reject(
            new Error(
              'The element a user-event call types into left the document; the call stopped before its next key.',
            ),
          )
      }, delay)
    }),
})
