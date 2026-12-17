// @vitest-environment jsdom

/**
 * Pins the sticky refresh-failure flag `keepDataOnError` callers render their warning from: set only by a failure beside data, held while Apollo
 * clears `error` for the next request in flight, and cleared only by a settled result that follows a request in flight — never by a cache write
 * that lands with `loading: false`.
 */

import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useRefreshFailed } from './useRefreshFailed.ts'

type State = Parameters<typeof useRefreshFailed>[0]

const DATA = { widget: { id: 1 } }
const CACHE_WRITTEN_DATA = { widget: { id: 1, role: 'viewer' } }
const ERROR = new Error('Response not successful: Received status code 503')

const firstLoad: State = { data: undefined, error: undefined, loading: true }
const firstLoadFailed: State = { data: undefined, error: ERROR, loading: false }
const settled: State = { data: DATA, error: undefined, loading: false }
const settledByCacheWrite: State = { data: CACHE_WRITTEN_DATA, error: undefined, loading: false }
const failedOverData: State = { data: DATA, error: ERROR, loading: false }
const inFlightOverData: State = { data: DATA, error: undefined, loading: true }

function renderFlag(initial: State) {
  return renderHook((state: State) => useRefreshFailed(state), { initialProps: initial })
}

afterEach(() => {
  cleanup()
})

describe('useRefreshFailed', () => {
  it('is never set by a first load that fails with no data', () => {
    const { rerender, result } = renderFlag(firstLoad)
    rerender(firstLoadFailed)
    expect(result.current).toBe(false)
  })

  it('is set by a failure while data is on screen', () => {
    const { rerender, result } = renderFlag(settled)
    expect(result.current).toBe(false)
    rerender(failedOverData)
    expect(result.current).toBe(true)
  })

  it('stays set across every render of the next request in flight, where Apollo has cleared the error', () => {
    const { rerender, result } = renderFlag(settled)
    rerender(failedOverData)
    rerender(inFlightOverData)
    expect(result.current).toBe(true)
    rerender(inFlightOverData)
    expect(result.current).toBe(true)
  })

  it('clears once a request that went to the network settles successfully', () => {
    const { rerender, result } = renderFlag(settled)
    rerender(failedOverData)
    rerender(inFlightOverData)
    rerender(settled)
    expect(result.current).toBe(false)
  })

  it('stays set when new data lands with no request in flight', () => {
    const { rerender, result } = renderFlag(settled)
    rerender(failedOverData)
    rerender(settledByCacheWrite)
    expect(result.current).toBe(true)
  })

  it('stays set when a retry settles with no data', () => {
    const { rerender, result } = renderFlag(settled)
    rerender(failedOverData)
    rerender(firstLoad)
    rerender(firstLoadFailed)
    expect(result.current).toBe(true)
  })
})
