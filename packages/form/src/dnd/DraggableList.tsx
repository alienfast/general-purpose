import type { ExtendMui } from '@alienfast/ui/ExtendMui'
import { ListItem } from '@alienfast/ui/list/ListItem'
import { css as ecss } from '@emotion/css'
import { Draggable, type DroppableProvided, type DroppableStateSnapshot } from '@hello-pangea/dnd'
import DragHandleOutlined from '@mui/icons-material/DragHandleOutlined'
import { List, ListItemIcon, type ListProps, useTheme } from '@mui/material'
import type { CSSProperties, ReactElement } from 'react'

export interface ContentComponentProps {
  className?: string
  index: number
  value: any
}
export interface DraggableListProps extends ExtendMui<ListProps> {
  toId: (value: any) => string
  provided: DroppableProvided
  renderListItemContent: (props: ContentComponentProps) => ReactElement
  snapshot: DroppableStateSnapshot
  value: any[]
}

export const DraggableList = (props: DraggableListProps) => {
  const { provided, renderListItemContent, snapshot, toId, value: items, ...rest } = props
  const theme = useTheme()
  return (
    <List {...rest}>
      {items.map((value: any, index: number) => {
        const id = toId(value)
        return (
          <Draggable key={id} draggableId={id} index={index}>
            {(provided, snapshot) => {
              return (
                <div
                  ref={provided.innerRef}
                  {...provided.draggableProps}
                  {...provided.dragHandleProps}
                  style={provided.draggableProps.style as CSSProperties}
                >
                  <ListItem
                    sx={[
                      { '&:hover .MuiListItemIcon-root': { visibility: 'inherit' } },
                      snapshot.isDragging && {
                        // paper styling when dragging
                        backgroundColor: 'background.paper',
                        boxShadow: theme.shadows[4],
                        // suggested by dnd library
                        userSelect: 'none',
                      },
                    ]}
                  >
                    <ListItemIcon
                      sx={[
                        { ml: -1.5, mr: 0, visibility: 'hidden', width: 20 },
                        snapshot.isDragging && { visibility: 'inherit' },
                      ]}
                    >
                      <DragHandleOutlined fontSize="large" />
                    </ListItemIcon>
                    {renderListItemContent({ className: ecss({ paddingleft: 4 }), index, value })}
                  </ListItem>
                </div>
              )
            }}
          </Draggable>
        )
      })}
    </List>
  )
}
