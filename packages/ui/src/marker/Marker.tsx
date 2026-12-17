import type { ReactNode } from 'react'

export const Marker = (props: { id: string; children: ReactNode }) => {
  return <div {...props} style={{ display: 'none' }} />
}
