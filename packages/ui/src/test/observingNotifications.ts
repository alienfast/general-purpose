/**
 * What a failed-write play uses to prove a failure's one surface is the form's own copy: `observingNotifications` records every notification while
 * the play runs, `expectNoRawTransportText` then proves neither the page nor a toast carries the transport text, and `expectOnlyNotification` proves a
 * failure answered after the form unmounted went out as exactly one notification.
 */
import { expect, fn, screen } from 'storybook/test'
import { eventBus } from '../EventBus.tsx'
import { RAW_TRANSPORT_TEXT } from './rawTransportText.ts'
import { settleDelayedEmits } from './settleDelayedEmits.ts'

/**
 * Runs `run` with every notification recorded, since a failure's one surface is the banner and nothing may toast it as well. Recording starts only once an
 * earlier story's delayed notices have landed, so the listener holds this play's notifications alone.
 */
export async function observingNotifications(
  run: (listener: ReturnType<typeof fn>) => Promise<void>,
) {
  await settleDelayedEmits()
  const listener = fn()
  const subscription = eventBus.subscribe('notification', listener)
  try {
    await run(listener)
  } finally {
    subscription.remove()
  }
}

/** For a failure answered while the form is mounted, whose one surface is the form: settles the delayed notices, then asserts nothing was announced. */
export async function expectNoNotifications(listener: ReturnType<typeof fn>) {
  await expectNoRawTransportText(listener)
  expect(listener).not.toHaveBeenCalled()
}

/** Settles the 500ms delayed notices, then asserts `message` went out once at `severity` (`null` for a severity-less success notice) and nothing else did. */
export async function expectOnlyNotification(
  listener: ReturnType<typeof fn>,
  message: string,
  severity: string | null = 'error',
) {
  await new Promise((resolve) => setTimeout(resolve, 600))
  expect(listener.mock.calls).toEqual([[severity === null ? { message } : { message, severity }]])
}

/** Outlasts the 500ms delayed notices, so a late toast would have landed by now. */
export async function expectNoRawTransportText(listener: ReturnType<typeof fn>) {
  await new Promise((resolve) => setTimeout(resolve, 600))
  expect(screen.queryByText(RAW_TRANSPORT_TEXT)).toBeNull()
  for (const [notification] of listener.mock.calls) {
    expect(String(notification.message)).not.toMatch(RAW_TRANSPORT_TEXT)
  }
}
