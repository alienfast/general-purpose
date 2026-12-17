'use client'

import { Link as MuiLink, type LinkProps as MuiLinkProps } from '@mui/material'
import { sxxRest } from './ExtendMui.ts'
import { type UseClickProps, useClick, useClickOmit, useClickPick } from './useClick.tsx'

export interface LinkProps extends MuiLinkProps, UseClickProps<MuiLinkProps> {
  href?: string
}

export const Link = (props: LinkProps) => {
  const clickProps = useClick<MuiLinkProps, LinkProps>(useClickPick<MuiLinkProps, LinkProps>(props))
  const rest = useClickOmit<MuiLinkProps, LinkProps>(props)
  // not sure why we had to add cursor: 'pointer' here, but without it the link doesn't show pointer cursor on hover
  return <MuiLink {...clickProps} {...sxxRest({ cursor: 'pointer' }, rest)} />
}
