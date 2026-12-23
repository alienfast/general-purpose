export type AttachmentActionSeverity = 'error' | 'warning'

/**
 * A plain `Error` thrown from an `Attachments` action renders at error severity. An action whose outcome is only unconfirmed — the write may still have
 * applied — throws this at `warning` instead, which `Attachments` honors inline and on the after-unmount notification bus alike.
 */
export class AttachmentActionError extends Error {
  readonly severity: AttachmentActionSeverity

  constructor(message: string, severity: AttachmentActionSeverity) {
    super(message)
    this.name = 'AttachmentActionError'
    this.severity = severity
  }
}
