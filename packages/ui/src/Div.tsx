import { styled } from '@mui/material'
import type { CSSProperties, HTMLAttributes } from 'react'

/**
 * Layout-neutral styles for containers like Form, SinglePurposeContainer.
 * Use with `style` prop or `sx` prop to avoid SSR hydration mismatches
 * (Emotion's `css` prop generates different class hashes on server vs client).
 */
export const inheritLayoutStyle: CSSProperties = {
  alignItems: 'inherit',
  display: 'inherit',
  flex: 'inherit',
  flexDirection: 'inherit',
  gap: 'inherit',
  justifyContent: 'inherit',
  maxWidth: '100%',
  position: 'relative',
  width: '100%',
}

export interface DivProps extends HTMLAttributes<HTMLDivElement> {}

/**
 * Create a div that is layout neutral
 */
export const Div = styled('div')<DivProps>(inheritLayoutStyle)
