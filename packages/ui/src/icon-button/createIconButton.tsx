import { Logger } from '@alienfast/logger'
import {
  IconButton,
  type IconButtonProps,
  type SvgIconProps,
  Tooltip,
  useThemeProps,
} from '@mui/material'

import { type ComponentType, memo } from 'react'
import { useTranslation } from 'react-i18next'

import type { WithRequired } from '../types.ts'
import { propsAreEqual } from '../util/propsAreEqual.ts'

const log = Logger.get('createIconButton')

export interface UiIconButtonProps extends WithRequired<IconButtonProps, 'onClick'> {
  /** Only display on direct hover over button */
  hoverOnly?: boolean
  /**
   * Disable the `hoverOnly` reveal, using a theme `defaultProps` override
   */
  disableHover?: boolean
  /**
   * Swap the glyph the variant was built with. For a two-state toggle, this is what keeps the
   * button ONE component type across the flip — picking between two variants instead would remount it and drop focus.
   */
  Icon?: ComponentType<SvgIconProps>
  IconProps?: SvgIconProps
  id: string // stable handle for tests
  /**
   * Custom tooltip text. If not provided, falls back to translated 'tooltip' key.
   */
  tooltip?: string
}

export interface Args {
  Icon: ComponentType<SvgIconProps>
  ns?: string | string[]
}

export function createIconButton({ ns, Icon: DefaultIcon }: Args) {
  // biome-ignore lint/correctness/noComponentHookFactories: every variant is built once at module scope, never during a render
  const UiIconButton = (props: UiIconButtonProps) => {
    const {
      disableHover,
      hoverOnly,
      Icon = DefaultIcon,
      IconProps,
      size = 'medium',
      tooltip,
      ...rest
    } = useThemeProps({
      name: 'UiIconButton',
      props,
    })

    const { t } = useTranslation(ns)
    const tooltipText = tooltip ?? t('tooltip') ?? ''
    return (
      <IconButton
        // The tooltip wraps the (aria-hidden) icon, so it never names the button — this is what does. The
        // namespace default counts: a button relying on it showed a tooltip on hover while staying nameless to
        // screen readers and to getByRole('button', { name }). A caller aria-label still overrides.
        aria-label={tooltipText || undefined}
        size={size}
        {...rest}
        onClick={(e) => {
          e.stopPropagation()
          e.preventDefault()
          rest.onClick(e)
        }}
        className="UiIconButton-root"
        sx={
          hoverOnly && !disableHover
            ? {
                '@media (hover: none)': { opacity: 1 }, // always show on mobile
                '&:hover': { opacity: 1 },
                opacity: 0,
              }
            : undefined
        }
      >
        <Tooltip title={tooltipText} placement="bottom" className="UiIconButton-tooltip">
          <Icon fontSize={size} {...IconProps} className="UiIconButton-icon" />
        </Tooltip>
      </IconButton>
    )
  }

  return memo(UiIconButton, propsAreEqual(log))
}
