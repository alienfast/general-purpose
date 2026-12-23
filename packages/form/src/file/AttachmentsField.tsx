import { FormControl, FormHelperText, FormLabel } from '@mui/material'
import { type FocusEvent, useContext, useId } from 'react'
import type { Accept } from 'react-dropzone'
import type { ControlConfig } from '../ControlConfig.ts'
import { FormContext } from '../FormContext.ts'
import { useControl } from '../useControl.ts'
import {
  type AttachmentItem,
  AttachmentsBody,
  type PersistedAttachment,
} from './AttachmentsBody.tsx'

export type { AttachmentItem, PersistedAttachment } from './AttachmentsBody.tsx'

/**
 * Wrap a persisted file (`{ filename, url }`, no id) as a `PersistedAttachment` for single-file form fields. The url doubles as a stable synthetic id: a
 * single field holds at most one item, so collisions can't occur.
 */
export const toAttachmentItem = (
  file: { filename: string; url: string } | null | undefined,
): PersistedAttachment | undefined =>
  file ? { attachment: { filename: file.filename, url: file.url }, id: file.url } : undefined

/**
 * Map a single-file field's value to an upload variable. `null` is a deletion and clears the file on the server; `undefined` is a field that never held
 * one and is omitted, as is an unchanged persisted item, so the server keeps what it has. A new `File` uploads.
 */
export const toSubmittedUpload = (
  value: AttachmentItem | null | undefined,
): File | null | undefined => {
  if (value === null) return null
  return value instanceof File ? value : undefined
}

/** Multi mode holds `AttachmentItem[]`; single mode holds the scalar, `null` once the file was deleted. */
type AttachmentsFieldValue = AttachmentItem[] | AttachmentItem | null | undefined

export interface AttachmentsFieldProps extends ControlConfig {
  disabled?: boolean
  accept?: Accept
  /**
   * A value-shape discriminant. When false the field holds a single scalar (`AttachmentItem | null | undefined`) instead of an array, and a drop
   * replaces the file. Defaults to true.
   */
  multiple?: boolean
}

// `===` on an array is never true across a change that lands back on the same members, so add-then-remove would leave the field dirty. Beside a list, a
// missing one (`undefined`, or `null` from a nullable model) is the same nothing as `[]`. Between scalars `null` stays distinct: in single mode it is a
// deletion to submit.
const sameItems = (a: unknown, b: unknown): boolean => {
  if (!Array.isArray(a) && !Array.isArray(b)) return a === b
  const x = a ?? []
  const y = b ?? []
  return (
    Array.isArray(x) &&
    Array.isArray(y) &&
    x.length === y.length &&
    x.every((item, index) => item === y[index])
  )
}

const toItems = (value: AttachmentsFieldValue): AttachmentItem[] => {
  if (!value) return []
  return Array.isArray(value) ? value : [value]
}

/**
 * Staged attachments as a final-form field: dropped files accumulate in form state (alongside any persisted attachments) and persist on the parent form's
 * submit. Use this when documents must submit atomically with other fields; for standalone upload-on-drop surfaces use the formless `Attachments` instead.
 * Renders the same `AttachmentsBody` as `Attachments`, so the two are visually identical by construction.
 *
 * Like every control it takes its label, hint and validation from the field name and the form's schema. A `placeholder` in the field's locale entry is the
 * dropzone prompt.
 */
export const AttachmentsField = (props: AttachmentsFieldProps) => {
  const { accept, disabled, multiple = true } = props
  const { margin } = useContext(FormContext)
  const id = useId()
  const { error, helperText, input, label, placeholder, required } = useControl<
    AttachmentsFieldValue,
    AttachmentsFieldProps
  >({ ...props, isEqual: props.isEqual ?? sameItems }, { labelsOverride: 'floating' }) // under `labels="placeholder"` the group would lose its label

  const items = toItems(input.value)
  const labelId = `${id}-label`
  const helperId = `${id}-helper`

  // The container's focus events bubble from every row button and the dropzone; the field is entered or left only when focus crosses its edge.
  const crossesEdge = (event: FocusEvent<HTMLElement>) =>
    !event.currentTarget.contains(event.relatedTarget)

  return (
    <FormControl
      aria-labelledby={label ? labelId : undefined}
      disabled={disabled}
      error={error}
      margin={margin}
      required={required}
      role="group"
      sx={{ display: 'flex' }}
      onBlur={(event) => {
        if (crossesEdge(event)) input.onBlur()
      }}
      onFocus={(event) => {
        if (crossesEdge(event)) input.onFocus()
      }}
    >
      {label && (
        <FormLabel id={labelId} sx={{ mb: 0.5 }}>
          {label}
        </FormLabel>
      )}
      <AttachmentsBody
        accept={accept}
        describedBy={helperText ? helperId : undefined}
        disabled={disabled}
        invalid={error}
        items={items}
        multiple={multiple}
        prompt={placeholder}
        onAddFiles={(files) => {
          if (multiple) {
            input.onChange(items.concat(files))
            return
          }
          const [file] = files
          if (file) input.onChange(file)
        }}
        onDelete={(index) => {
          if (!multiple) {
            input.onChange(null)
            return
          }
          input.onChange(items.filter((_, i) => i !== index))
        }}
      />
      {helperText && (
        <FormHelperText data-test="HelperText" id={helperId}>
          {helperText}
        </FormHelperText>
      )}
    </FormControl>
  )
}
