import { Logger } from '@alienfast/logger'
import type { ReactElement } from 'react'
import { SpyMany } from './SpyMany.tsx'

const log = Logger.get('SpyEntities')

export interface SpyEntitiesRenderArgs {
  deleted: number
  count: number
}

export interface SpyEntitiesProps {
  children: (args: SpyEntitiesRenderArgs) => ReactElement
  /**
   * name of field array e.g. items - MUST be a field array, not a single entity
   */
  name: string
}

export const SpyEntities = (props: SpyEntitiesProps) => {
  const { children, name } = props
  return (
    <SpyMany names={[name]}>
      {(values) => {
        log.debug('render (deletedFieldSubscriptions)', values)
        let deleted = 0
        let count = 0

        const nameValues: any[] = values[name] || []
        nameValues.forEach((item: any) => {
          if (item.deleted === true) {
            deleted++
          }
          count++
        })
        return children({ count, deleted })
      }}
    </SpyMany>
  )
}
