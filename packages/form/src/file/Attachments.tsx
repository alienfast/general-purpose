import { eventBus } from '@alienfast/ui/EventBus'
import { useEffect, useRef, useState } from 'react'
import type { Accept } from 'react-dropzone'
import type { AttachmentActionSeverity } from './AttachmentActionError.ts'
import { AttachmentsBody, type PersistedAttachment } from './AttachmentsBody.tsx'

interface ActionFailure {
  message: string
  severity: AttachmentActionSeverity
}

export type { PersistedAttachment } from './AttachmentsBody.tsx'

interface AttachmentsBaseProps {
  disabled?: boolean
  /** Overrides the dropzone text. Defaults to a prompt that follows whether files are present. */
  prompt?: string
  accept?: Accept
  /**
   * The component is pending from the call until the returned promise settles, so resolve only once `attachments` / `attachment` reflects the change: a
   * promise that settles first lets the stale list show again. A rejection shows inline; one named `AbortError` is not a failure and shows nothing.
   */
  onDelete: (id: string | number) => unknown
}

interface MultiAttachmentsProps extends AttachmentsBaseProps {
  multiple?: true
  /** Withdraws the per-row Delete while uploads stay governed by `disabled`. Multi-file only. Defaults to true. */
  canDelete?: boolean
  attachments: PersistedAttachment[]
  /** Receives every accepted file of a drop. Pending until the returned promise settles (see `onDelete`). */
  onUpload: (files: File[]) => unknown
}

interface SingleAttachmentsProps extends AttachmentsBaseProps {
  multiple: false
  attachment: PersistedAttachment | null
  /**
   * Replaces the current `attachment`: a drop is accepted while one is present, so the callback must supersede it rather than add a second. Pending until
   * the returned promise settles (see `onDelete`).
   */
  onUpload: (file: File) => unknown
}

// Structural, so two installed copies of the package still agree on what an `AttachmentActionError` is.
const isAttachmentActionError = (err: unknown): err is Error & { severity: unknown } =>
  err instanceof Error && err.name === 'AttachmentActionError' && 'severity' in err

const isAbort = (err: unknown) => err instanceof Error && err.name === 'AbortError'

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
  // `pending` is state, so a second press can land before the render that shows it.
  const inFlight = useRef(false)
  // A caught failure not yet seen painted. The unmount cleanup below emits it on the bus if `setError` never committed (React discards it when the unmount
  // lands in the same commit); the effect keyed on `error` clears it once it did, and only if it is the same failure, since a newer one staged meanwhile
  // is still unpainted.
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
    if (inFlight.current) return
    inFlight.current = true
    setError(null)
    setPending(true)
    try {
      await action()
    } catch (err) {
      if (isAbort(err)) return
      const failure: ActionFailure = {
        message: err instanceof Error ? err.message : String(err),
        severity: isAttachmentActionError(err) && err.severity === 'warning' ? 'warning' : 'error',
      }
      // Unmounted, `setError` is a silent no-op, so the failure goes straight to the bus.
      if (mounted.current) {
        pendingErrorRef.current = failure
        setError(failure)
      } else {
        eventBus.emit('notification', { message: failure.message, severity: failure.severity })
      }
    } finally {
      inFlight.current = false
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
