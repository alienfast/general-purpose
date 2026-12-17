import { Stack } from '@mui/material'
import type { ReactNode } from 'react'
import { Container, Item } from '../Layout.tsx'
import { B2, Caption } from '../typo/index.tsx'

/**
 * Renders every state of a small, branch-heavy component in one story, each row labelled with the state and the output
 * it should produce. A per-state story export hides whether the args actually reach the branch they claim to — a mislabelled
 * fixture just renders something plausible in isolation. Side by side, a row whose output contradicts its label is obvious.
 */
export interface StateCase {
  title: string
  expected: string
  render: ReactNode
}

export interface StatesMatrixProps {
  cases: StateCase[]
}

export const StatesMatrix = ({ cases }: StatesMatrixProps) => (
  <Stack>
    {cases.map(({ title, expected, render }) => (
      <Container key={title} sx={{ alignItems: 'center' }}>
        <Item size={{ sm: 6, xs: 12 }}>
          <B2>{title}</B2>
          <Caption>{expected}</Caption>
        </Item>
        <Item size="auto">{render}</Item>
      </Container>
    ))}
  </Stack>
)
