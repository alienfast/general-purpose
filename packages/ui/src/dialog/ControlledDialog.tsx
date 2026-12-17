import { Logger } from '@alienfast/logger'
import type { ComponentType } from 'react'
import { Dialog } from './Dialog.tsx'
import type { DialogControl, ManagedDialogProps } from './useDialogManager.ts'

const log = Logger.get('ControlledDialog')

/**
 * A content renders its `DialogTitle` in the same commit as anything a user can act on: on its first render when the title is static, otherwise by rendering
 * nothing until the title's data has answered. A swap that removes the focused control leaves focus on the dialog itself, and the title is what names it.
 */
export interface ControlledDialogContentProps<V, E, A> {
  AddContent?: ComponentType<A>
  EditContent?: ComponentType<E>
  ViewContent?: ComponentType<V>
}

export interface ControlledDialogProps<V, E, A>
  extends ManagedDialogProps,
    ControlledDialogContentProps<V, E, A> {}

export interface ControlledDialogImplementationProps<
  V = DialogControl,
  E = DialogControl,
  A = DialogControl,
> extends ManagedDialogProps,
    Partial<ControlledDialogContentProps<V, E, A>> {}

export function ControlledDialog<V = DialogControl, E = DialogControl, A = DialogControl>(
  props: ControlledDialogProps<V, E, A>,
) {
  const {
    AddContent,
    EditContent,
    ViewContent,

    // --- DialogControl args not intended for Dialog
    entityId,
    mode,
    cancel,
    close,
    openAdd,
    openEdit,
    openView,
    // --- DialogControl args not intended for Dialog

    ...rest // all Dialog props
  } = props

  const dialogControl = { cancel, close, entityId, mode, openAdd, openEdit, openView }
  const AddContentAny: any = AddContent as any
  const EditContentAny: any = EditContent as any
  const ViewContentAny: any = ViewContent as any
  log.debug('render', entityId, mode)
  return (
    <Dialog {...rest}>
      {mode === 'add' && !entityId && <AddContentAny {...dialogControl} />}
      {mode === 'edit' && entityId && <EditContentAny {...dialogControl} />}
      {mode === 'view' && entityId && <ViewContentAny {...dialogControl} />}
    </Dialog>
  )
}
