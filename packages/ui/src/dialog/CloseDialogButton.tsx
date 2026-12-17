import CloseOutlined from '@mui/icons-material/CloseOutlined'
import { IconButton, type IconButtonProps, Tooltip } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { ExtendMui } from '../ExtendMui.ts'

export interface CloseDialogButtonProps extends Omit<ExtendMui<IconButtonProps>, 'onClick'> {
  onClick: IconButtonProps['onClick'] // require
}

/**
 * Intended to be the mobile rendered X at the top left of the DialogHeader
 */
export const CloseDialogButton = (props: CloseDialogButtonProps) => {
  const { 'aria-label': ariaLabel, ...rest } = props
  const { t } = useTranslation('CloseDialogButton')
  const tooltip = t('tooltip')
  return (
    // describeChild: a caller-supplied aria-label must stay the button's name; the tooltip becomes its description
    // instead of competing with it (Tooltip spreads children.props last, so an unnamed default alone isn't enough).
    <Tooltip title={tooltip} placement="bottom" describeChild>
      <IconButton aria-label={ariaLabel ?? tooltip} {...rest} size="small">
        <CloseOutlined color="action" />
      </IconButton>
    </Tooltip>
  )
}
