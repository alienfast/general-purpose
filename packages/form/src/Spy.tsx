import { Logger } from '@alienfast/logger'
import type { ReactNode } from 'react'
import { SpyMany } from './SpyMany.tsx'

const log = Logger.get('Spy')

export interface SpyProps {
  name: string
  children: (renderProps: { value: any }) => ReactNode
}

/**
 * Optimized Field rendering to snatch a single value for use in the subtree
 */
export const Spy = (props: SpyProps) => {
  const { children, name } = props
  return (
    <SpyMany names={[name]}>
      {(values) => {
        const value = values[name]
        log.debug(`Spied`, value, 'for', name, values)
        return children({ value })
      }}
    </SpyMany>
  )
}
