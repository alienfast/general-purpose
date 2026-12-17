import { css as ecss } from '@emotion/css'
import { type SvgIconProps, useTheme } from '@mui/material'
import { type ComponentType, memo, type Ref } from 'react'
import { Button, type ButtonProps } from '../button/Button.tsx'
import { BORDER_RADIUS } from '../themeTokens.ts'
import { Subtitle2 } from '../typo/index.tsx'

export interface NavButtonProps extends ButtonProps {
  /**
   * In cases where paths are matched based on hash, we cannot default to pattern matching
   */
  forceInactive?: boolean
  Icon?: ComponentType<SvgIconProps>
  ref?: Ref<HTMLButtonElement>
  tenantName?: string
  to?: string
}

export const NavButton = memo(function NavButton(props: NavButtonProps) {
  const { children, forceInactive, Icon, ref, tenantName, to, ...rest } = props
  const theme = useTheme()
  const buttonProps: Partial<ButtonProps> = !to
    ? { href: '#', ...rest }
    : { tenantName, to, ...rest }

  return (
    // use component `a` so that right-click open in new tab will work
    <Button
      color="inherit"
      activeClassName={
        forceInactive
          ? undefined
          : ecss({
              backgroundColor: theme.palette.primary.light,
              color: theme.palette.primary.main,
            })
      }
      sx={{
        borderRadius: BORDER_RADIUS,
        justifyContent: 'flex-start',
        textTransform: 'none',
        transition: theme.transitions.create('background-color', {
          duration: theme.transitions.duration.shortest,
        }),
        width: '95%',
      }}
      component="a"
      disableRipple
      onClick={props.onClick}
      {
        ...buttonProps /* https://github.com/mui-org/material-ui/pull/16315 */
      }
      ref={ref}
    >
      {Icon && <Icon fontSize="small" sx={{ mr: 1 }} />}
      <Subtitle2 component="span">{children}</Subtitle2>
    </Button>
  )
})
