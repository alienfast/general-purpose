import { Stack, type StackProps } from '@mui/material'
import { inheritLayoutStyle } from '../Div.tsx'
import { sxxRest } from '../ExtendMui.ts'

export interface SinglePurposeContainerProps extends StackProps {
  /**
   * When true (default), takes its place from the parent (no fixed positioning) while laying out its own children as a centered column.
   * Set to false for standalone fixed-center positioning.
   */
  inheritLayout?: boolean
}

export const SinglePurposeContainer = (props: SinglePurposeContainerProps) => {
  const { inheritLayout = true, ...rest } = props

  if (inheritLayout) {
    // Its own column, not the parent's display: a block parent (a story, a page frame) would otherwise make it a block, and nothing would center.
    return (
      <Stack
        {...sxxRest(
          { ...inheritLayoutStyle, alignItems: 'center', display: 'flex', flexDirection: 'column' },
          rest,
        )}
      />
    )
  }

  return (
    <Stack
      {...sxxRest(
        {
          alignItems: 'center',
          inset: 0,
          justifyContent: 'center',
          position: 'fixed',
          px: 4,
        },
        rest,
      )}
    />
  )
}
