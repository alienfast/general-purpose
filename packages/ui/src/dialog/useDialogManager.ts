import { Logger } from '@alienfast/logger'
import { type ModalProps, useEventCallback } from '@mui/material'

import { type ReactEventHandler, type SyntheticEvent, useMemo, useState } from 'react'

import type { DialogProps } from './Dialog.tsx'

const log = Logger.get('useDialogManager')

export type Mode = null | undefined | 'add' | 'edit' | 'view'
export type DialogManagerEntityID = null | undefined | number | string // usually number id, but sometimes string like dataUrl

export function assertEntityIdNumber(entityId: DialogManagerEntityID): asserts entityId is number {
  if (typeof entityId !== 'number') {
    throw new Error(`entityId must be a number, got ${typeof entityId}`)
  }
}

interface State {
  entityId: DialogManagerEntityID
  mode: Mode
  previousMode: Mode
}

/**
 * Actions that can be performed to effect state of the dialog
 */
export interface DialogControl extends Omit<State, 'previousMode'> {
  cancel: ReactEventHandler<unknown>
  close: ModalProps['onClose']
  openAdd: () => void
  openEdit: (entityId: DialogManagerEntityID) => void
  openView: (entityId: DialogManagerEntityID) => void
}

/**
 * Base args for any Dialog managed by this component
 */
export interface ManagedDialogProps extends DialogProps, DialogControl {}

export interface UseDialogManagerResult extends DialogControl {
  // Dialog specific args
  // disableBackdropClick: boolean deprecated. Use the onClose prop with the `reason` argument to filter the `backdropClick`
  // onBackdropClick: ReactEventHandler<unknown>
  onClose: ModalProps['onClose']
  open: boolean
}

export const useDialogManager = (args: {
  id: string // do differentiate logs
  onClose?: ModalProps['onClose']
  /**
   * @internal testing only
   */
  entityId?: DialogManagerEntityID
  /**
   * @internal testing only
   */
  mode?: Mode
}): UseDialogManagerResult => {
  const [entityId, setEntityId] = useState<DialogManagerEntityID | undefined>(args.entityId)
  const [mode, setMode] = useState<Mode | undefined>(args.mode)
  const [previousMode, setPreviousMode] = useState<Mode | null>(null)

  const openView = useEventCallback((entityId: DialogManagerEntityID) => {
    log.debug(args.id, 'openView')
    setEntityId(entityId)
    setPreviousMode(mode)
    setMode('view')
  })

  const openAdd = useEventCallback(() => {
    log.debug(args.id, 'openAdd')
    setPreviousMode(mode)
    setEntityId(null)
    setMode('add')
  })

  const openEdit = useEventCallback((entityId: DialogManagerEntityID) => {
    log.debug(args.id, 'openEdit')
    setPreviousMode(mode)
    setEntityId(entityId)
    setMode('edit')
  })

  const close: ModalProps['onClose'] = useEventCallback((evt, reason) => {
    log.debug(args.id, 'close', evt, reason)
    if (reason === 'backdropClick' && mode !== 'view') return // disable backdrop click
    const { onClose } = args
    const event = evt as SyntheticEvent<unknown>
    // avoid issues with pooled events since we re-propagate the event here
    if (event?.persist) {
      event.persist()
    }

    setEntityId(null)
    setMode(null)
    if (onClose) onClose(event, 'escapeKeyDown')
  })

  const cancel = useEventCallback((event: SyntheticEvent<unknown>) => {
    log.debug(args.id, 'cancel')
    if (!previousMode) {
      close(event, 'escapeKeyDown')
      return
    }

    // return it to the previousMode
    setMode(previousMode)
    setPreviousMode(null)
  })

  // const backdropClick = useEventCallback((event: SyntheticEvent<unknown>) => {
  //   log.debug(args.id, 'backdropClick', { entityId, mode, previousMode })
  //   cancel(event)
  // })

  const result = useMemo(
    () => ({
      cancel,
      close,
      entityId,
      mode,

      // dialog specific args
      // onBackdropClick: backdropClick,
      onClose: close, // for easy spread on dialog
      open: !!mode, // for easy spread on dialog
      openAdd,
      openEdit,
      openView,
    }),
    [cancel, close, entityId, mode, openAdd, openEdit, openView],
  )

  return result
}
