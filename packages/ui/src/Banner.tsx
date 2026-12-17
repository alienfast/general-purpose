import { P } from '@alienfast/ui/typo'
import { Avatar, Collapse, Divider, Paper, Stack, type SvgIconProps } from '@mui/material'
import type { ComponentType, ReactNode } from 'react'

export interface BannerProps {
  children: ReactNode
  Icon: ComponentType<SvgIconProps>
  open?: boolean
}

/**
 * @see feature request https://github.com/mui-org/material-ui/issues/13100
 * @see spec https://material.io/design/components/banners.html#specs
 */
export const Banner = (props: BannerProps) => {
  const { children, Icon, open = true } = props

  return (
    <Collapse in={open}>
      <Paper elevation={0} sx={{ p: 2, pr: 1 }}>
        <Stack direction="row" sx={{ alignItems: 'center' }}>
          <Avatar sx={{ bgcolor: 'primary.main' }}>
            <Icon />
          </Avatar>
          <P component="div">{children}</P>
        </Stack>
      </Paper>
      <Divider />
    </Collapse>
  )
}
