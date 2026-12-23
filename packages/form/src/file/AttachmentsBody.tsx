import { AlertContent } from '@alienfast/ui/AlertContent'
import { DeleteIconButton } from '@alienfast/ui/icon-button'
import { Container, Item } from '@alienfast/ui/Layout'
import { Link } from '@alienfast/ui/Link'
import { ListItem } from '@alienfast/ui/list/ListItem'
import { Caption } from '@alienfast/ui/typo'
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined'
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined'
import { CircularProgress, List, ListItemText, Stack } from '@mui/material'
import { useLayoutEffect, useRef, useState } from 'react'
import { type Accept, useDropzone } from 'react-dropzone'
import { useTranslation } from 'react-i18next'
import type { AttachmentActionSeverity } from './AttachmentActionError.ts'

/** A persisted attachment with an ID and attachment metadata. */
export interface PersistedAttachment {
  id: string | number
  attachment: {
    url: string
    filename: string
  }
}

/** A row in the list — either persisted (downloadable) or a not-yet-uploaded File. */
export type AttachmentItem = PersistedAttachment | File

const isPersisted = (item: AttachmentItem): item is PersistedAttachment => 'id' in item

/**
 * Wrap a persisted file (`{ filename, url }`, no id) as a `PersistedAttachment` for single-file form fields. The url doubles as a stable synthetic id: a
 * single field holds at most one item, so collisions can't occur.
 */
export const toAttachmentItem = (
  file: { filename: string; url: string } | null | undefined,
): PersistedAttachment | undefined =>
  file ? { attachment: { filename: file.filename, url: file.url }, id: file.url } : undefined

/**
 * Map a single-file field's value to an upload variable: a new `File` uploads, a deleted field (`undefined`) clears with `null`, and an unchanged persisted
 * item is omitted (`undefined`) so the server keeps it.
 */
export const toSubmittedUpload = (
  value: AttachmentItem | null | undefined,
): File | null | undefined =>
  value === undefined ? null : value instanceof File ? value : undefined

const fileName = (item: AttachmentItem) =>
  isPersisted(item) ? item.attachment.filename : item.name
const extension = (item: AttachmentItem) => {
  const name = fileName(item)
  const dot = name.lastIndexOf('.')
  return dot > 0 && dot < name.length - 1 ? name.slice(dot + 1).toUpperCase() : '—'
}

export interface AttachmentsBodyProps {
  items: AttachmentItem[]
  onAddFiles: (files: File[]) => void
  onDelete: (index: number) => void
  disabled?: boolean
  /**
   * When false, rows render no Delete while the dropzone stays governed by `disabled`. Defaults to true.
   * Meaningful only with `multiple`: single mode replaces a file by deleting it.
   */
  canDelete?: boolean
  /** Overrides the dropzone text. Defaults to a state-based prompt (empty vs. populated). */
  prompt?: string
  accept?: Accept
  /** When false, limits picking to one file and hides the dropzone while one is present (delete to replace). Defaults to true. */
  multiple?: boolean
  /** Instant flows only — a mutation is in flight. */
  pending?: boolean
  /** Instant flows only — surface an upload/delete failure, at `errorSeverity`. */
  error?: string | null
  /** The severity of the `error` alert. Defaults to `error`. */
  errorSeverity?: AttachmentActionSeverity
}

/**
 * Sole rendering for both `Attachments` (instant) and `AttachmentsField` (staged): a list of attachment rows (icon ·
 * filename link · extension · delete) above a clear drag-and-drop zone that is also click-to-browse (and
 * keyboard-accessible) via react-dropzone. The wrappers differ only in how add/delete are wired (immediate mutation
 * vs. form-state) — never in appearance, because both render this. There is no separate upload button: the dropzone is
 * the single affordance.
 */
export const AttachmentsBody = (props: AttachmentsBodyProps) => {
  const {
    items,
    onAddFiles,
    onDelete,
    disabled,
    canDelete = true,
    prompt,
    accept,
    multiple = true,
    pending,
    error,
    errorSeverity = 'error',
  } = props
  const { t } = useTranslation('common')
  const [rejection, setRejection] = useState<string | null>(null)
  const empty = items.length === 0
  const dropText = prompt ?? (empty ? t('noAttachmentsDragPrompt') : t('dragAndDropMore'))
  const pendingReason = t('attachmentsInFlight')

  const listRef = useRef<HTMLUListElement>(null)
  // The row holding focus, kept past the row's removal: React delivers no blur while it commits, so a row that unmounts under focus leaves this set.
  const focusedRowRef = useRef<{ index: number; row: HTMLElement } | null>(null)

  const { getRootProps, getInputProps, isDragActive, rootRef } = useDropzone({
    accept,
    disabled: pending,
    multiple,
    // react-dropzone v20 defaults paste-to-upload on; this component is drop and click only.
    noPaste: true,
    // Handle accepted + rejected in one onDrop so the rejection message is set-or-cleared atomically per drop:
    // react-dropzone fires onDropRejected before onDropAccepted, so two separate handlers race (a partial-accept
    // drop — one valid + one wrong-type — would set then immediately clear the rejection, swallowing it silently).
    onDrop: (accepted, rejections) => {
      // react-dropzone v20 keeps in-limit files in `accepted` and rejects only the surplus, so a single-file drop
      // of two files can land one wrong-type rejection with no `too-many-files` error at all — the drop's own file
      // count (accepted + rejections) is what actually identifies "more than one file hit a single-file dropzone",
      // not the library's error code. Multi-file mode never trips this: `multiple` gates it off directly, and with
      // `maxFiles` unset there `too-many-files` can't fire regardless.
      const overLimit = !multiple && accepted.length + rejections.length > 1
      setRejection(
        rejections.length === 0
          ? null
          : overLimit
            ? t('onlyOneFileAllowed')
            : t('unsupportedFileType'),
      )
      if (!overLimit && accepted.length > 0) onAddFiles(accepted)
    },
  })

  // A row removed under focus drops it to <body>; hand it to the row now at that position, else the last row, else the dropzone.
  // Runs every commit: removal can coincide with additions, so no item count can gate it.
  useLayoutEffect(() => {
    const focused = focusedRowRef.current
    if (focused === null || focused.row.isConnected) return
    focusedRowRef.current = null
    if (document.activeElement !== null && document.activeElement !== document.body) return
    const deletes = listRef.current?.querySelectorAll<HTMLElement>('[id^="attachment-delete-"]')
    const target = deletes?.[Math.min(focused.index, deletes.length - 1)] ?? rootRef.current
    target?.focus()
  })

  return (
    <Stack spacing={1}>
      {/* error (instant mutation failure) and rejection (drop validation) are independent — render both so a
          stale mutation error can't mask a fresh drop rejection, or vice versa. */}
      {error != null && <AlertContent severity={errorSeverity}>{error}</AlertContent>}
      {rejection != null && <AlertContent>{rejection}</AlertContent>}
      {(items.length > 0 || (disabled && empty)) && (
        <List ref={listRef} sx={{ bgcolor: 'background.paper' }}>
          {disabled && empty && (
            <ListItem>
              <ListItemText secondary={t('noAttachments')} sx={{ textAlign: 'center' }} />
            </ListItem>
          )}
          {items.map((item, index) => {
            const name = fileName(item)
            const url = isPersisted(item) ? item.attachment.url : undefined
            return (
              <ListItem
                key={isPersisted(item) ? item.id : `${name}-${index}`}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget))
                    focusedRowRef.current = null
                }}
                onFocus={(event) => {
                  focusedRowRef.current = { index, row: event.currentTarget }
                }}
              >
                <Container sx={{ alignItems: 'center', width: 1 }}>
                  <Item size="auto" sx={{ color: 'text.secondary', display: 'flex' }}>
                    <InsertDriveFileOutlined />
                  </Item>
                  <Item size={6} sx={{ minWidth: 0 }}>
                    <ListItemText
                      primary={
                        url ? (
                          <Link href={url} rel="noopener noreferrer" target="_blank">
                            {name}
                          </Link>
                        ) : (
                          name
                        )
                      }
                      slotProps={{
                        primary: {
                          sx: {
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          },
                        },
                      }}
                    />
                  </Item>
                  <Item sx={{ textAlign: 'center' }}>
                    <ListItemText secondary={extension(item)} />
                  </Item>
                  {!disabled && canDelete && (
                    <Item size="auto">
                      <DeleteIconButton
                        // Not `disabled`: the browser drops focus from a button that becomes disabled, and the row's own delete is what makes it so.
                        aria-disabled={pending || undefined}
                        IconProps={pending ? { color: 'disabled' } : undefined}
                        id={`attachment-delete-${isPersisted(item) ? item.id : index}`}
                        tooltip={pending ? pendingReason : t('delete')}
                        onClick={() => {
                          if (pending) return
                          setRejection(null)
                          onDelete(index)
                        }}
                      />
                    </Item>
                  )}
                </Container>
              </ListItem>
            )
          })}
        </List>
      )}
      {!disabled && (multiple || empty) && (
        <Stack
          // react-dropzone drops the tab stop while disabled, which would eject focus mid-write; caller props spread last, so these hold it.
          {...getRootProps(
            pending ? { 'aria-label': pendingReason, role: 'button', tabIndex: 0 } : undefined,
          )}
          direction="row"
          spacing={1}
          sx={{
            alignItems: 'center',
            bgcolor: isDragActive ? 'primary.light' : 'background.paper',
            border: '2px dashed',
            borderColor: isDragActive ? 'primary.main' : 'divider',
            borderRadius: 1,
            color: isDragActive ? 'primary.main' : 'text.secondary',
            cursor: pending ? 'default' : 'pointer',
            justifyContent: 'center',
            px: 2,
            py: 2.5,
          }}
        >
          <input {...getInputProps()} />
          {pending ? (
            <CircularProgress size={20} />
          ) : (
            <>
              <UploadFileOutlined />
              <Caption sx={{ color: 'inherit' }}>{dropText}</Caption>
            </>
          )}
        </Stack>
      )}
    </Stack>
  )
}
