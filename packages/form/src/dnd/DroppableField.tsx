import { Logger } from '@alienfast/logger'
import {
  DragDropContext,
  Droppable,
  type DroppableProvided,
  type DroppableStateSnapshot,
  type DropResult,
} from '@hello-pangea/dnd'

import { Component, type ReactElement } from 'react'
import { Field } from 'react-final-form'

import type { SetValue } from '../mutators.ts'
import { useMutators } from '../useMutators.tsx'

const log = Logger.get('DroppableField')

export interface Item {
  id: string
  content: string
}

// a little function to help us with reordering the result
const reorder = (list: Item[], startIndex: number, endIndex: number) => {
  const result = Array.from(list)
  const [removed] = result.splice(startIndex, 1)
  result.splice(endIndex, 0, removed)

  return result
}

export type RenderFn = (renderArgs: {
  provided: DroppableProvided
  snapshot: DroppableStateSnapshot
  value: any[]
}) => ReactElement

export interface DroppableFieldProps {
  name: string
  children: RenderFn
}

export interface InnerListProps {
  children: RenderFn
  provided: DroppableProvided
  snapshot: DroppableStateSnapshot
  value: any[]
}

/**
 * Render optimization - do not re-render if the value list has not changed
 * @see https://github.com/atlassian/react-beautiful-dnd#recommended-droppable-performance-optimisation
 */

// biome-ignore lint/style/useReactFunctionComponents: .
class InnerList extends Component<InnerListProps> {
  public shouldComponentUpdate(nextProps: InnerListProps) {
    if (this.props.value === nextProps.value) {
      return false
    }
    return true
  }

  public render() {
    const { children, provided, snapshot, value } = this.props
    return children({ provided, snapshot, value })
  }
}
/**
 * Requires mutator `setValue` to be supplied to the `Form`
 */
export const DroppableField = (props: DroppableFieldProps) => {
  const { children, name } = props
  const { setValue } = useMutators()

  const onDragEnd = (result: DropResult, persistedItems: Item[], setValue: SetValue) => {
    log.debug('onDragEnd', result, persistedItems)
    if (!setValue) {
      const msg = 'setValue mutator must be provided to <Form/> in order to support DroppableField.'
      log.error(msg)
      throw new Error(msg)
    }
    // dropped outside the list
    if (!result.destination) {
      return
    }

    const items = reorder(persistedItems, result.source.index, result.destination.index)
    setValue(props.name, items)
  }

  return (
    <Field name={name}>
      {({ input }) => (
        <DragDropContext
          onDragEnd={(result) => onDragEnd(result, input.value, setValue as SetValue)}
        >
          <Droppable droppableId={name}>
            {(provided, snapshot) => (
              <div ref={provided.innerRef}>
                <InnerList
                  // biome-ignore lint/correctness/noChildrenProp: out of our control - comes from react-beautiful-dnd
                  children={children}
                  provided={provided}
                  snapshot={snapshot}
                  value={input.value}
                />
              </div>
            )}
          </Droppable>
        </DragDropContext>
      )}
    </Field>
  )
}
