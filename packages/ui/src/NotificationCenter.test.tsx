// @vitest-environment jsdom

/**
 * WHY: Tests for the queue cap + dedupe and the sessionStorage hand-off.
 * We render the real <NotificationCenter /> and drive it via eventBus.emit('notification', ...)
 * — the same public surface used by all callers — so the cap/dedupe/drain behavior is
 * tested against the actual closures rather than local reimplementations.
 */

import '@testing-library/jest-dom/vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { eventBus } from './EventBus.tsx'
import {
  NotificationCenter,
  notificationQueue,
  reloadWithToast,
  STORAGE_KEY,
} from './NotificationCenter.tsx'

function makeWindowMock(sessionStorageOverrides?: Partial<Storage>) {
  const mockReload = vi.fn()
  const mockSetItem = vi.fn()
  const mockGetItem = vi.fn().mockReturnValue(null)
  const mockRemoveItem = vi.fn()

  const mockWindow = {
    location: { reload: mockReload },
    sessionStorage: {
      getItem: mockGetItem,
      removeItem: mockRemoveItem,
      setItem: mockSetItem,
      ...sessionStorageOverrides,
    },
  }

  return { mockGetItem, mockReload, mockRemoveItem, mockSetItem, mockWindow }
}

describe('reloadWithToast', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('writes the notification to sessionStorage and reloads', async () => {
    const { mockWindow, mockSetItem, mockReload } = makeWindowMock()
    vi.stubGlobal('window', mockWindow)
    const { reloadWithToast: rWT } = await import('./NotificationCenter.tsx')
    const notification = { message: 'Saved!' }

    rWT(notification)

    expect(mockSetItem).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify([notification]))
    expect(mockReload).toHaveBeenCalledTimes(1)
  })

  it('appends to an existing queue in sessionStorage', async () => {
    const existing = [{ message: 'First' }]
    const { mockWindow, mockGetItem, mockSetItem, mockReload } = makeWindowMock()
    mockGetItem.mockReturnValue(JSON.stringify(existing))
    vi.stubGlobal('window', mockWindow)
    const { reloadWithToast: rWT } = await import('./NotificationCenter.tsx')

    rWT({ message: 'Second' })

    expect(mockSetItem).toHaveBeenCalledWith(
      STORAGE_KEY,
      JSON.stringify([{ message: 'First' }, { message: 'Second' }]),
    )
    expect(mockReload).toHaveBeenCalledTimes(1)
  })

  it('still reloads even when sessionStorage.setItem throws', async () => {
    const { mockWindow, mockReload } = makeWindowMock({
      setItem: vi.fn().mockImplementation(() => {
        throw new Error('QuotaExceeded')
      }),
    })
    vi.stubGlobal('window', mockWindow)
    // The catch block calls log.warn, which requires globalThis.logWriter
    vi.stubGlobal('logWriter', { write: vi.fn() })
    const { reloadWithToast: rWT } = await import('./NotificationCenter.tsx')

    expect(() => rWT({ message: 'Toast' })).not.toThrow()
    expect(mockReload).toHaveBeenCalledTimes(1)
  })

  it('replaces a corrupted (non-array) sessionStorage value', async () => {
    const { mockWindow, mockGetItem, mockSetItem, mockReload } = makeWindowMock()
    mockGetItem.mockReturnValue('"corrupted-string"')
    vi.stubGlobal('window', mockWindow)
    const { reloadWithToast: rWT } = await import('./NotificationCenter.tsx')
    const notification = { message: 'Fresh' }

    rWT(notification)

    expect(mockSetItem).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify([notification]))
    expect(mockReload).toHaveBeenCalledTimes(1)
  })

  it('is a no-op (no reload) when window is undefined', async () => {
    vi.stubGlobal('window', undefined)
    const { reloadWithToast: rWT } = await import('./NotificationCenter.tsx')

    expect(() => rWT({ message: 'test' })).not.toThrow()
  })
})

describe('NotificationCenter component behavior', () => {
  beforeEach(() => {
    notificationQueue.length = 0
    window.sessionStorage.clear()
    // The logger requires globalThis.logWriter; initialize a no-op writer
    vi.stubGlobal('logWriter', { write: vi.fn() })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('caps the error queue at 5 — 6th distinct error is dropped', () => {
    render(<NotificationCenter />)

    act(() => {
      for (let i = 0; i < 6; i++) {
        eventBus.emit('notification', { message: `Err ${i}`, severity: 'error' })
      }
    })

    // MAX_QUEUE_LENGTH is 5. The 6th error is dropped by the cap check
    // (notificationQueue.length >= MAX_QUEUE_LENGTH). Queue holds index 0..4.
    expect(notificationQueue.length).toBe(5)
  })

  it('caps non-error notifications at the same limit — protects against unbounded growth', () => {
    render(<NotificationCenter />)

    act(() => {
      for (let i = 0; i < 6; i++) {
        // No severity = non-error; cap applies uniformly to protect against
        // a misbehaving caller emitting many distinct messages.
        eventBus.emit('notification', { message: `Success ${i}` })
      }
    })

    // MAX_QUEUE_LENGTH is 5. The 6th distinct non-error is dropped.
    expect(notificationQueue.length).toBe(5)
  })

  it('deduplicates identical message+severity within the queue', () => {
    render(<NotificationCenter />)

    act(() => {
      eventBus.emit('notification', { message: 'A', severity: 'error' })
      eventBus.emit('notification', { message: 'B', severity: 'error' })
      eventBus.emit('notification', { message: 'A', severity: 'error' }) // duplicate of index 0
    })

    // A is at index 0 (active + in queue), B is at index 1, duplicate-A was dropped
    expect(notificationQueue.length).toBe(2)
    expect(notificationQueue[0].message).toBe('A')
    expect(notificationQueue[1].message).toBe('B')
  })

  it('deduplicates against the active (currently-displayed) notification', () => {
    render(<NotificationCenter />)

    act(() => {
      eventBus.emit('notification', { message: 'A', severity: 'error' })
    })

    // A is now the active notification (in queue at index 0, open=true)
    expect(notificationQueue.length).toBe(1)

    act(() => {
      // Emit a duplicate of the currently-displayed notification
      eventBus.emit('notification', { message: 'A', severity: 'error' })
    })

    // Duplicate was dropped — queue still holds only A
    expect(notificationQueue.length).toBe(1)
  })

  it('deduplicates against the active notification even when the queue has been drained', () => {
    // Isolates the active-state dedupe path. The previous test also passes via
    // the in-queue dedupe (since A is both active AND at queue[0] after the first
    // emit). Here we drain the queue between emits so only the active-state
    // dedupe branch can catch the duplicate — simulating the C3 transition
    // window between handleExited's shift and openNext's state reset.
    render(<NotificationCenter />)

    act(() => {
      eventBus.emit('notification', { message: 'A', severity: 'error' })
    })
    notificationQueue.length = 0
    expect(notificationQueue.length).toBe(0)

    act(() => {
      eventBus.emit('notification', { message: 'A', severity: 'error' })
    })

    // Without the active-state dedupe, the duplicate would push to the empty queue.
    // The C3 fix (notification.message !== '' && message-equality check) keeps it out.
    expect(notificationQueue.length).toBe(0)
  })

  it('drains pending toasts from sessionStorage on mount and clears the storage key', () => {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify([{ message: 'Welcome back' }]))

    act(() => {
      render(<NotificationCenter />)
    })

    // After mount, the storage key must be cleared
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull()
    // The notification was enqueued and is now displayed
    expect(screen.getByText('Welcome back')).toBeInTheDocument()
  })

  it('drain skips entries that fail isValidPersistedNotification', () => {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { message: 'OK' },
        { message: 123 }, // wrong type
        { message: 'Bad sev', severity: 'critical' }, // invalid severity
        { duration: 'forever', message: 'Bad dur' }, // invalid duration
        'just-a-string', // not an object
      ]),
    )

    act(() => {
      render(<NotificationCenter />)
    })

    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull()
    // Only the first valid entry was processed; no crash from invalid entries
    expect(screen.getByText('OK')).toBeInTheDocument()
    // 4 invalid entries were skipped — only 1 item in queue
    expect(notificationQueue.length).toBe(1)
  })

  it('renders error notification inside an Alert (with severity indicator)', () => {
    const { container } = render(<NotificationCenter />)

    act(() => {
      eventBus.emit('notification', { message: 'Boom', severity: 'error' })
    })

    expect(screen.getByText('Boom')).toBeInTheDocument()
    // Error severity renders via MUI <Alert>, which has the MuiAlert-root class
    expect(container.querySelector('.MuiAlert-root')).not.toBeNull()
  })

  it('renders non-error notification as the plain Snackbar (not Alert)', () => {
    const { container } = render(<NotificationCenter />)

    act(() => {
      eventBus.emit('notification', { message: 'Saved' })
    })

    expect(screen.getByText('Saved')).toBeInTheDocument()
    // Plain severity uses MuiSnackbarContent, not MuiAlert
    expect(container.querySelector('.MuiAlert-root')).toBeNull()
  })

  it('dismisses a default toast on a click away, but not one that sets its own duration', async () => {
    render(<NotificationCenter />)
    // The Snackbar's ClickAwayListener arms on a timeout after it mounts, so each click waits a tick first.
    const clickAway = async () => {
      await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
      act(() => fireEvent.click(document.body))
    }
    act(() => eventBus.emit('notification', { message: 'Saved' }))
    await clickAway()
    await waitFor(() => expect(screen.queryByText('Saved')).toBeNull())
    act(() => eventBus.emit('notification', { duration: 8000, message: 'Replaced' }))
    await clickAway()
    // Outlasts the exit transition a dismissal would start, which the default toast above ran to completion.
    await act(() => new Promise((resolve) => setTimeout(resolve, 500)))
    expect(screen.getByText('Replaced')).toBeInTheDocument()
  })

  it('keeps a notification with a null duration through a click away until Escape or its close button dismisses it', async () => {
    render(<NotificationCenter />)
    act(() =>
      eventBus.emit('notification', { duration: null, message: 'Stays', severity: 'warning' }),
    )
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
    act(() => fireEvent.click(document.body))
    // Outlasts the exit transition a dismissal would start.
    await act(() => new Promise((resolve) => setTimeout(resolve, 500)))
    expect(screen.getByText('Stays')).toBeInTheDocument()

    fireEvent.keyDown(document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByText('Stays')).toBeNull())

    act(() =>
      eventBus.emit('notification', { duration: null, message: 'Closable', severity: 'warning' }),
    )
    fireEvent.click(await screen.findByRole('button', { name: /close/i }))
    await waitFor(() => expect(screen.queryByText('Closable')).toBeNull())
  })
})

describe('reloadWithToast (direct export)', () => {
  it('is the same function exported by the module', () => {
    // Verify the named export is accessible for callers
    expect(typeof reloadWithToast).toBe('function')
  })
})
