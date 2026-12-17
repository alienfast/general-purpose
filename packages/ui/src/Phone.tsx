import { Link } from './Link.tsx'

export const Phone = (props: { children: string | null | undefined }) => {
  const { children } = props
  return <Link href={`tel:${children}`}>{children || ''}</Link>
}
