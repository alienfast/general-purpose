'use client'

import { useState } from 'react'

interface RefreshState {
  data: unknown
  error?: unknown
  loading: boolean
}

type Phase = 'ok' | 'failed' | 'retrying'

/**
 * The companion to `useQuery`'s `keepDataOnError`: whether the last re-read of data still on screen failed. Apollo clears `error` while a poll or
 * refetch is in flight, so a warning keyed on `error` itself would vanish the moment the next request starts and re-announce on every tick of an
 * outage. A failure beside data sets the flag; only a request that then goes to the network and settles without error clears it.
 *
 * A settled result alone is not that evidence: a cache write from another query (a mutation's payload, a sibling watcher's answer) emits a complete
 * result with `loading: false` and no error although this document was never re-read. A re-read that goes over the network — a `refetchAfterWrite`,
 * a mutation's `refetchQueries`, a poll tick, a `refetch()` — renders `loading: true` before its answer, because an HTTP link answers in a later
 * task than React's flush of that render, so seeing `loading` after the failure is what marks a retry. A link answering synchronously would skip it.
 */
export function useRefreshFailed({ data, error, loading }: RefreshState): boolean {
  const [phase, setPhase] = useState<Phase>('ok')
  const next = nextPhase(phase, data !== undefined, !!error, loading)
  if (next !== phase) setPhase(next)
  return next !== 'ok'
}

function nextPhase(phase: Phase, hasData: boolean, hasError: boolean, loading: boolean): Phase {
  if (hasError && hasData) return 'failed'
  if (phase === 'failed' && loading) return 'retrying'
  if (phase === 'retrying' && hasData && !loading) return 'ok'
  return phase
}
