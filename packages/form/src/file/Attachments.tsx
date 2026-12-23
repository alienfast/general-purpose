import { eventBus } from '@alienfast/ui/EventBus'
import { useEffect, useRef, useState } from 'react'
import type { Accept } from 'react-dropzone'
import { AttachmentActionError, type AttachmentActionSeverity } from './AttachmentActionError.ts'
import { AttachmentsBody, type PersistedAttachment } from './AttachmentsBody.tsx'

interface ActionFailure {
  message: string
  severity: AttachmentActionSeverity
}

interface AttachmentsBaseProps {
  disabled?: boolean
  prompt?: string
  accept?: Accept
}

interface MultiAttachmentsProps extends AttachmentsBaseProps {
  multiple?: true
  /** Withdraws the per-row Delete while uploads stay governed by `disabled`. Defaults to true. Multi-file only: single mode replaces a file by deleting it. */
  canDelete?: boolean
  attachments: PersistedAttachment[]
  onUpload: (files: File[]) => unknown
  onDelete: (id: string | number) => unknown
}

interface SingleAttachmentsProps extends AttachmentsBaseProps {
  multiple: false
  attachment: PersistedAttachment | null
  onUpload: (file: File) => unknown
  onDelete: (id: string | number) => unknown
}

/**
 * `multiple` is a typed discriminant, not just a rendering flag: single mode swaps the array contract
 * (`attachments` + `onUpload(files)`) for the scalar one (`attachment` + `onUpload(file)`), so a single-file
 * consumer can't be silently handed the wrong shape.
 */
export type AttachmentsProps = MultiAttachmentsProps | SingleAttachmentsProps

/**
 * Formless, instant attachments: dropping/selecting a file uploads immediately and the trash icon deletes
 * immediately, both via the supplied mutation callbacks. No `<Form>` required. Defaults to multi-file; pass
 * `multiple={false}` for the single-file contract. For attachments that must submit atomically with other form
 * fields, use `AttachmentsField` instead.
 */
export const Attachments = (props: AttachmentsProps) => {
  const { disabled, prompt, accept } = props
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<ActionFailure | null>(null)
  const mounted = useRef(true)
  // Holds a caught failure that has not yet been observed as painted. The mount-cleanup effect below emits it
  // on the bus if it is still set when the component goes away; the effect keyed on `error` clears it once the state
  // update actually commits, so a later close with no new failure stays silent. It clears only the failure it saw
  // commit: a newer one staged meanwhile is still unpainted.
  const pendingErrorRef = useRef<ActionFailure | null>(null)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const staged = pendingErrorRef.current
      if (staged !== null) {
        eventBus.emit('notification', { message: staged.message, severity: staged.severity })
        pendingErrorRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (error !== null && pendingErrorRef.current === error) pendingErrorRef.current = null
  }, [error])

  const run = async (action: () => unknown) => {
    setError(null)
    setPending(true)
    try {
      await action()
    } catch (err) {
      const failure: ActionFailure = {
        message: err instanceof Error ? err.message : String(err),
        severity: err instanceof AttachmentActionError ? err.severity : 'error',
      }
      // This catch is the only channel a failed action is reported on. Already unmounted,
      // `setError` would be a silent no-op — hence the immediate bus emit below. Still mounted, `setError` can still
      // be discarded by React if the unmount lands in the same commit as this update, so the failure is staged in
      // `pendingErrorRef` first: the mount-cleanup effect above emits it if that update never painted, and the other
      // effect clears it once `error` actually commits.
      if (mounted.current) {
        pendingErrorRef.current = failure
        setError(failure)
      } else {
        eventBus.emit('notification', { message: failure.message, severity: failure.severity })
      }
    } finally {
      setPending(false)
    }
  }

  const items: PersistedAttachment[] =
    props.multiple === false ? (props.attachment ? [props.attachment] : []) : props.attachments

  return (
    <AttachmentsBody
      accept={accept}
      canDelete={props.multiple === false ? undefined : props.canDelete}
      disabled={disabled}
      error={error?.message}
      errorSeverity={error?.severity}
      items={items}
      multiple={props.multiple !== false}
      pending={pending}
      prompt={prompt}
      onAddFiles={(files) =>
        void run(() => {
          if (props.multiple === false) {
            const [file] = files
            if (file) return props.onUpload(file)
            return undefined
          }
          return props.onUpload(files)
        })
      }
      onDelete={(index) => {
        const item = items[index]
        if (item) void run(() => props.onDelete(item.id))
      }}
    />
  )
}
