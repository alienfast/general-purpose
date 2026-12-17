import type { ReactNode } from 'react'
import { sxxRest } from '../ExtendMui.ts'
import { BORDER_RADIUS, LIST_ITEM_SELECTED_COLOR_SX } from '../themeTokens.ts'
import { ListItem, type ListItemProps } from './ListItem.tsx'

export interface ListHeaderProps extends Omit<ListItemProps, 'children'> {
  children: ReactNode
}

/** A styled list header with a grey background and top border-radius matching the parent List. */
export const ListHeader = ({ children, ...rest }: ListHeaderProps) => {
  return (
    <ListItem
      {...sxxRest(
        {
          // don't alter the bg on hover
          '&:hover': { backgroundColor: LIST_ITEM_SELECTED_COLOR_SX },
          backgroundColor: LIST_ITEM_SELECTED_COLOR_SX,
          borderRadius: `${BORDER_RADIUS} ${BORDER_RADIUS} 0px 0px`,
          fontWeight: 500,
        },
        rest,
      )}
    >
      {children}
    </ListItem>
  )
}
