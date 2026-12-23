import type { ReactNode } from 'react'
import { sxxRest } from '../ExtendMui.ts'
import { LIST_ITEM_SELECTED_COLOR_SX } from '../themeTokens.ts'
import { ListItem, type ListItemProps } from './ListItem.tsx'

// Spread in, so key sorting cannot move these ahead of the `borderRadius` shorthand that would reset them.
const SQUARE_BOTTOM_SX = { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }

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
          borderRadius: 1,
          ...SQUARE_BOTTOM_SX,
          fontWeight: 500,
        },
        rest,
      )}
    >
      {children}
    </ListItem>
  )
}
