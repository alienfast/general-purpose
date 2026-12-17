import { Card } from '@mui/material'
import type { ReactNode } from 'react'
import { Container, Item } from '../Layout.tsx'

export const SingleCardContainer = (props: { children: ReactNode }) => {
  return (
    <Container sx={{ justifyContent: 'space-around' }}>
      <Item size={{ md: 6, sm: 8, xs: 12 }}>
        <Card>{props.children}</Card>
      </Item>
    </Container>
  )
}
