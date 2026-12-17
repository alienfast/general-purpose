import PhotoFilterOutlined from '@mui/icons-material/PhotoFilterOutlined'
import { ACTION_ICONS } from '../icon-action-button/index.ts'
import { createIconButton } from './createIconButton.tsx'

// Outlined. The glyphs come from ACTION_ICONS so a standalone button and the row action for the same verb cannot
// drift apart; a button with no action-type twin (the photo editor) names its own.
export const AddIconButton = createIconButton({
  Icon: ACTION_ICONS.add,
  ns: 'AddIconButton',
})
export const CancelIconButton = createIconButton({
  Icon: ACTION_ICONS.cancel,
  ns: 'CancelIconButton',
})
export const CheckIconButton = createIconButton({ Icon: ACTION_ICONS.check, ns: 'CheckIconButton' })
export const ClearIconButton = createIconButton({ Icon: ACTION_ICONS.clear, ns: 'ClearIconButton' })
export const DeleteIconButton = createIconButton({
  Icon: ACTION_ICONS.delete,
  ns: 'DeleteIconButton',
})
export const EditIconButton = createIconButton({ Icon: ACTION_ICONS.edit, ns: 'EditIconButton' })
export const EditPhotoIconButton = createIconButton({
  Icon: PhotoFilterOutlined,
  ns: 'EditPhotoIconButton',
})
export const SaveIconButton = createIconButton({ Icon: ACTION_ICONS.done, ns: 'SaveIconButton' })

export { IconButtonSpacer } from './IconButtonSpacer.tsx'
