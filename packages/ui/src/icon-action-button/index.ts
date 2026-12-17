import AddCircleOutlineOutlined from '@mui/icons-material/AddCircleOutlineOutlined'
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined'
import ArrowDownwardOutlined from '@mui/icons-material/ArrowDownwardOutlined'
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined'
import ArrowUpwardOutlined from '@mui/icons-material/ArrowUpwardOutlined'
import ArticleOutlined from '@mui/icons-material/ArticleOutlined'
import AttachFileOutlined from '@mui/icons-material/AttachFileOutlined'
import AutoDeleteOutlined from '@mui/icons-material/AutoDeleteOutlined'
import CheckOutlined from '@mui/icons-material/CheckOutlined'
import ClearOutlined from '@mui/icons-material/ClearOutlined'
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined'
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined'
import DoneOutlineOutlined from '@mui/icons-material/DoneOutlineOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import HistoryOutlined from '@mui/icons-material/HistoryOutlined'
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined'
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined'
import MergeOutlined from '@mui/icons-material/MergeOutlined'
import MoreVertOutlined from '@mui/icons-material/MoreVertOutlined'
import NoteAddOutlined from '@mui/icons-material/NoteAddOutlined'
import RemoveCircleOutlineOutlined from '@mui/icons-material/RemoveCircleOutlineOutlined'
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined'
import RestoreOutlined from '@mui/icons-material/RestoreOutlined'
import SendOutlinedIcon from '@mui/icons-material/SendOutlined'
import SwapHorizontalCircleOutlined from '@mui/icons-material/SwapHorizontalCircleOutlined'
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined'
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined'
import type { SvgIconProps } from '@mui/material'
import type { ComponentType } from 'react'
import { createIconActionButton } from './createIconActionButton.tsx'

/**
 * One glyph per action, read by BOTH the row-action buttons below (through ACTION_BUTTON_MAP) and OverflowMenu's
 * `type` items — so the same action can never wear one icon in a row and another in a menu. An action that belongs
 * in neither channel (the ⋮ trigger) is deliberately absent; a menu-only one-off passes its own `icon` instead.
 */
export const ACTION_ICONS = {
  // MUI's Outlined suffix names the outlined THEME, and add_circle's outlined theme is the filled disc — AddCircleOutlined is
  // byte-identical to AddCircle. The ring-and-plus wanted here is a separate Material icon, add_circle_outline.
  add: AddCircleOutlineOutlined,
  archive: ArchiveOutlined,
  article: ArticleOutlined,
  attach: AttachFileOutlined,
  // Shares the ✕ with `clear`: both dismiss, and which word the tooltip uses is the caller's, not the glyph's.
  cancel: ClearOutlined,
  check: CheckOutlined,
  clear: ClearOutlined,
  copy: ContentCopyOutlined,
  delete: DeleteOutlineOutlined,
  done: DoneOutlineOutlined,
  edit: EditOutlined,
  expire: AutoDeleteOutlined,
  history: HistoryOutlined,
  manageAccess: ManageAccountsOutlined,
  merge: MergeOutlined,
  moveDown: ArrowDownwardOutlined,
  moveUp: ArrowUpwardOutlined,
  note: NoteAddOutlined,
  restart: RestartAltOutlined,
  restore: RestoreOutlined,
  revoke: RemoveCircleOutlineOutlined,
  send: SendOutlinedIcon,
  swap: SwapHorizontalCircleOutlined,
  // Breaking an association, not destroying the record — hence the broken link rather than `delete`'s trash.
  unlink: LinkOffOutlined,
  upload: UploadFileOutlined,
  view: VisibilityOutlined,
} as const satisfies Record<string, ComponentType<SvgIconProps>>

export type ActionType = keyof typeof ACTION_ICONS

// Outlined
export const ArticleIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.article,
  ns: 'ArticleIconButton',
})
export const AddIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.add,
  ns: 'AddIconButton',
})
export const ArchiveIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.archive,
  ns: 'ArchiveIconButton',
})
export const AttachIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.attach,
  ns: 'AttachIconButton',
})
export const CheckIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.check,
  ns: 'CheckIconButton',
})
export const DeleteIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.delete,
  ns: 'DeleteIconButton',
})
export const ExpireIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.expire,
  ns: 'ExpireIconButton',
})
export const RestartIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.restart,
  ns: 'RestartIconButton',
})
export const RestoreIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.restore,
  ns: 'RestoreIconButton',
})
export const RevokeIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.revoke,
  ns: 'RevokeIconButton',
})
export const EditIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.edit,
  ns: 'EditIconButton',
})
export const HistoryIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.history,
  ns: 'HistoryIconButton',
})
export const MergeIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.merge,
  ns: 'MergeIconButton',
})
export const MoveDownIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.moveDown,
  ns: 'MoveDownIconButton',
})
export const MoveUpIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.moveUp,
  ns: 'MoveUpIconButton',
})
export const NoteAddIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.note,
  ns: 'NoteIconButton',
})
export const ClearIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.clear,
  ns: 'ClearIconButton',
})
export const CopyIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.copy,
  ns: 'CopyIconButton',
})
export const CancelIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.cancel,
  ns: 'CancelIconButton',
})
export const DoneIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.done,
  ns: 'DoneIconButton',
})
export const SendIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.send,
  ns: 'SendIconButton',
})
export const ForwardIconActionButton = createIconActionButton({
  Icon: ArrowForwardOutlined,
  ns: 'ForwardIconButton',
})
export const SwapIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.swap,
  ns: 'SwapIconButton',
})
export const UnlinkIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.unlink,
  ns: 'UnlinkIconButton',
})
export const UploadIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.upload,
  ns: 'UploadIconButton',
})
export const ViewIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.view,
  ns: 'ViewIconButton',
})
/** Opens the surface that grants and revokes someone's access — a write, so not the `view` eye. */
export const ManageAccessIconActionButton = createIconActionButton({
  Icon: ACTION_ICONS.manageAccess,
  ns: 'ManageAccessIconButton',
})
/** Trigger for an overflow menu (⋮). Not an action type — rendered by OverflowMenu, never from a bucket. */
export const MoreIconActionButton = createIconActionButton({
  Icon: MoreVertOutlined,
  ns: 'MoreIconButton',
})
