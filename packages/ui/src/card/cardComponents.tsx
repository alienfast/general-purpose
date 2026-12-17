import { Card, CardActions, CardContent, CardHeader } from '@mui/material'

import type { ComposableComponents } from '../ComposableComponents.ts'
import { CardContentError } from './CardContentError.tsx'

export const cardComponents: ComposableComponents = {
  Actions: CardActions,
  Content: CardContent,
  ContentError: CardContentError,
  Header: CardHeader,
  Root: Card,
  type: 'Card',
}
