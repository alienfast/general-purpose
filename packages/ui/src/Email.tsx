import type { ReactNode } from 'react'
import { Link } from './Link.tsx'

export const Email = (props: { children: ReactNode }) => {
  const { children } = props
  return <Link href={`mailto:${String(children)}`}>{children}</Link>
}
