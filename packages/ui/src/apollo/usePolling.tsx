'use client'

import type { OperationVariables } from '@apollo/client'
import type { useQuery } from '@apollo/client/react'
import { useEffect } from 'react'

/**
 * This hook provides automated polling control when tabs are inactive
 */
export function usePolling<TData, TVariables extends OperationVariables>(
  result: Pick<useQuery.Result<TData, TVariables>, 'startPolling' | 'stopPolling'>,
  pollInterval: number | undefined,
) {
  const { startPolling, stopPolling } = result
  const disableInactiveTabPolling = pollInterval && pollInterval > 0

  useEffect(() => {
    if (!disableInactiveTabPolling) return

    let cleanup: (() => void) | undefined

    // Dynamic import to avoid `window is not defined` in SSR/RSC.
    // ifvisible accesses window at module evaluation time.
    import('@rosskevin/ifvisible').then(({ ifvisible }) => {
      const start = () => startPolling(pollInterval as number)
      ifvisible.on('idle', stopPolling)
      ifvisible.on('wakeup', start)

      cleanup = () => {
        ifvisible.off('idle', stopPolling)
        ifvisible.off('wakeup', start)
      }
    })

    return () => {
      cleanup?.()
    }
  }, [disableInactiveTabPolling, pollInterval, startPolling, stopPolling])
}
