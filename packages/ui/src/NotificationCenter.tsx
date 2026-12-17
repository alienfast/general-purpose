'use client'

import { Logger } from '@alienfast/logger'
import { Alert, Snackbar, useEventCallback } from '@mui/material'

import type { ReactNode } from 'react'
import { memo, useEffect, useState } from 'react'

import { Button } from './button/Button.tsx'
import { eventBus } from './EventBus.tsx'
import { propsAreEqual } from './util/propsAreEqual.ts'

const log = Logger.get('NotificationCenter')

const isIntegrationTest = process.env.INTEGRATION_TEST === 'true'

// under an integration test, shorten the durations so a run is not held up by queued messages
const DefaultDuration = isIntegrationTest ? 750 : 3000
const DefaultErrorDuration = isIntegrationTest ? 750 : 10000

const MAX_QUEUE_LENGTH = 5
export const STORAGE_KEY = 'pendingToasts'

export type OnAction = () => void
/**
 * When set, the notification renders as an MUI Alert with the given severity
 * (error → red, warning → amber, info → blue). When unset, the notification
 * renders as the default neutral Snackbar — that's the right default for
 * routine success messages, which should not draw the eye like an error does.
 */
export type NotificationSeverity = 'error' | 'warning' | 'info'
export interface Notification {
  action?: string
  /** `null` keeps the notification up until the person dismisses it with Escape or its close button. */
  duration?: number | null
  id?: number
  message: string
  onAction?: OnAction
  severity?: NotificationSeverity
}

const EmptyNotification: Notification = { message: '' }

let idCounter = 0
// global sideEffect object to queue notifications.
export const notificationQueue: Notification[] = []

/**
 * Validates a persisted notification entry recovered from sessionStorage.
 * Rejects entries with wrong types so corrupt storage cannot cause NaN
 * timeouts or render crashes (e.g. `duration: 'forever'`).
 */
function isValidPersistedNotification(n: unknown): n is Notification {
  if (!n || typeof n !== 'object') return false
  const obj = n as Record<string, unknown>
  if (typeof obj.message !== 'string' || obj.message === '') return false
  if (
    obj.severity !== undefined &&
    obj.severity !== 'error' &&
    obj.severity !== 'warning' &&
    obj.severity !== 'info'
  )
    return false
  if (
    obj.duration !== undefined &&
    obj.duration !== null &&
    (typeof obj.duration !== 'number' || !Number.isFinite(obj.duration))
  )
    return false
  return true
}

/**
 * Persist a notification to sessionStorage and reload the page.
 * The notification will be replayed by NotificationCenter on the next mount.
 *
 * WHY: Some callsites emit a toast then immediately call window.location.reload(),
 * which wipes the module-level queue before the component can display the toast.
 * sessionStorage survives a same-origin reload.
 *
 * SSR note: This function is a no-op when called from a non-browser context
 * (`typeof window === 'undefined'`). It is safe to import from server code, but
 * the call site must be a client component for the reload to actually fire.
 *
 * Serialization note: `action`, `onAction`, and `id` are intentionally excluded
 * from the parameter type — callbacks do not survive JSON serialization, and ids
 * are assigned by the queue on the next mount.
 */
export function reloadWithToast(
  notification: Omit<Notification, 'action' | 'onAction' | 'id'>,
): void {
  if (typeof window === 'undefined') return
  try {
    const existing = window.sessionStorage.getItem(STORAGE_KEY)
    const parsed: unknown = existing ? JSON.parse(existing) : []
    const queue: Notification[] = Array.isArray(parsed) ? (parsed as Notification[]) : []
    queue.push(notification)
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(queue))
  } catch (e) {
    log.warn('reloadWithToast: failed to persist notification', e)
  }
  window.location.reload()
}

export const NotificationCenter = memo(() => {
  log.debug('INTEGRATION_TEST', isIntegrationTest, 'DefaultDuration:', DefaultDuration)

  const [notification, setNotification] = useState<Notification>(EmptyNotification)
  const [open, setOpen] = useState(false)

  const openNext = useEventCallback(() => {
    // if already opened, only the handleExited can trigger the next
    if (open) {
      return
    }

    const notification = notificationQueue[0]
    if (notification) {
      setNotification(notification)
      setOpen(true)
    } else {
      // if no notifications remain, use an empty, unopened notification
      setNotification(EmptyNotification)
      setOpen(false)
    }
  })

  const enqueueNotification = useEventCallback((incoming: Notification) => {
    const enqueue = () => {
      // Cap: drop any new notification when the queue is full, regardless of severity.
      // Dedupe (below) is the primary defense against bursty identical messages.
      // The cap protects against catastrophic unbounded growth when a misbehaving
      // caller emits many distinct messages in rapid succession — e.g., 1000 unique
      // success toasts would enqueue without bound because dedupe only catches
      // identical message+severity pairs. Capping all severities uniformly is the
      // safer trade-off: a missed success toast in a rare flood scenario is far less
      // harmful than an unbounded queue consuming memory and blocking the UI.
      if (notificationQueue.length >= MAX_QUEUE_LENGTH) {
        log.debug('enqueueNotification: queue full, dropping notification', incoming)
        return
      }

      // Dedupe: only check non-empty messages to avoid matching EmptyNotification
      if (incoming.message !== '') {
        // Check against the currently displayed notification (not in queue).
        // Guard on non-empty message rather than `open` so that duplicates are
        // still dropped during the Snackbar exit transition (~200 ms window where
        // open===false but notification still holds the previous value).
        if (
          notification.message !== '' &&
          notification.message === incoming.message &&
          notification.severity === incoming.severity
        ) {
          log.debug('enqueueNotification: duplicate of active notification, dropping', incoming)
          return
        }

        // Check against all queued notifications
        const isDuplicate = notificationQueue.some(
          (n) => n.message === incoming.message && n.severity === incoming.severity,
        )
        if (isDuplicate) {
          log.debug('enqueueNotification: duplicate in queue, dropping', incoming)
          return
        }
      }

      incoming.id = ++idCounter
      notificationQueue.push(incoming)
      log.debug('enqueueNotification', notificationQueue.length, incoming)
      openNext()
    }

    enqueue()
  })

  const close = useEventCallback((reason: string, onAction?: OnAction | null) => {
    log.debug('close', reason, onAction, notification)
    const duration = (notification ? notification.duration : undefined) || 0
    if (reason === 'clickaway' && (notification.duration === null || duration !== 0)) {
      // allow clickaway on duration 0 (the default); a null or explicit duration is not dismissed by one
      log.debug(reason)
    } else {
      if (onAction) {
        onAction()
      }
      setOpen(false) // wait for exited to do more work
    }
  })

  /**
   * After snackbar exit, dequeue the current notification and trigger the next if there is one.
   */
  const handleExited = useEventCallback(() => {
    log.debug('handleExited')
    notificationQueue.shift()
    openNext()
  })

  useEffect(() => {
    // mount
    log.debug('mount')
    const subscription = eventBus.subscribe('notification', enqueueNotification)

    // Drain sessionStorage pending toasts persisted via reloadWithToast
    if (typeof window !== 'undefined') {
      try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY)
        if (raw) {
          // INVARIANT: removeItem must precede JSON.parse and the enqueue loop.
          // If a downstream consumer of enqueueNotification ever throws, the catch
          // block below also clears the key — but the BEFORE-parse clear is what
          // guarantees that even an unhandled exception inside the loop cannot
          // strand stale entries that would replay infinitely on every mount.
          window.sessionStorage.removeItem(STORAGE_KEY)
          const queued: unknown = JSON.parse(raw)
          if (Array.isArray(queued)) {
            for (const n of queued) {
              if (isValidPersistedNotification(n)) {
                enqueueNotification(n)
              } else {
                log.warn('drain: skipping invalid notification entry', n)
              }
            }
          }
        }
      } catch (e) {
        log.warn('drain pending toasts failed', e)
        window.sessionStorage.removeItem(STORAGE_KEY)
      }
    }

    // unmount callback
    return () => {
      log.debug('unmount')
      eventBus.unsubscribe(subscription)
    }
  }, [enqueueNotification])

  const {
    action: actionString = null,
    duration,
    id,
    onAction = null,
    message = '',
    severity,
  } = notification

  const autoHideDuration =
    duration === null
      ? null // null disables autohide
      : duration === undefined || duration === 0 // we default undefined to DefaultDuration
        ? severity === 'error'
          ? DefaultErrorDuration
          : DefaultDuration
        : duration // otherwise use duration given

  log.debug(
    'render open:',
    open,
    'id:',
    id,
    'duration:',
    duration,
    'autoHideDuration:',
    autoHideDuration,
    message,
    'INTEGRATION_TEST',
    isIntegrationTest,
    'DefaultDuration:',
    DefaultDuration,
  )

  // from the action string, create a button to trigger the action and dismiss the snackbar
  let action: ReactNode = null
  if (actionString) {
    action = (
      <Button
        key={actionString}
        color="secondary"
        onClick={() => close('action', onAction)}
        size="small"
      >
        {actionString}
      </Button>
    )
  }

  return (
    <Snackbar
      key={id}
      autoHideDuration={autoHideDuration}
      action={severity ? undefined : action}
      anchorOrigin={{ horizontal: 'center', vertical: 'bottom' }}
      onClose={(_event, reason) => close(reason, onAction)}
      open={open}
      message={severity ? undefined : <span id="message-id">{message}</span>}
      slotProps={{
        content: severity ? undefined : { 'aria-describedby': 'message-id' },
        transition: { onExited: handleExited },
      }}
    >
      {severity ? (
        <Alert
          action={action}
          aria-describedby="message-id"
          onClose={() => close('action', onAction)}
          severity={severity}
          variant="filled"
        >
          <span id="message-id">{message}</span>
        </Alert>
      ) : undefined}
    </Snackbar>
  )
}, propsAreEqual(log))
