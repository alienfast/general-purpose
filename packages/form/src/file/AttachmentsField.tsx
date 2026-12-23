import type { Accept } from 'react-dropzone'
import { Field } from 'react-final-form'
import { type AttachmentItem, AttachmentsBody } from './AttachmentsBody.tsx'

export {
  type AttachmentItem,
  type PersistedAttachment,
  toAttachmentItem,
  toSubmittedUpload,
} from './AttachmentsBody.tsx'

export interface AttachmentsFieldProps {
  name: string
  disabled?: boolean
  prompt?: string
  accept?: Accept
  /**
   * When false, the field holds a single scalar value (`AttachmentItem | undefined`) instead of an array, and the
   * dropzone hides once a file is present (delete to replace). Defaults to true (array of attachments).
   */
  multiple?: boolean
}

/**
 * Staged attachments as a final-form `<Field>`: dropped files accumulate in form state (alongside any persisted
 * attachments) and persist on the parent form's submit. Use this when documents must submit atomically with other
 * fields; for standalone upload-on-drop surfaces use the formless `Attachments` instead. Renders the same
 * `AttachmentsBody` as `Attachments`, so the two are visually identical by construction.
 *
 * `multiple` is a value-shape discriminant: multi (default) reads/writes `AttachmentItem[]`; single reads/writes a
 * scalar `AttachmentItem | undefined`.
 */
export const AttachmentsField = (props: AttachmentsFieldProps) => {
  const { name, disabled, prompt, accept, multiple = true } = props

  return (
    <Field name={name}>
      {({ input }) => {
        const value = input.value
        const items: AttachmentItem[] = multiple
          ? Array.isArray(value)
            ? value
            : []
          : value
            ? [value]
            : []
        // Write through the registered field's onChange, not a setValue mutator: only a change() on a registered field marks it `modified`.
        return (
          <AttachmentsBody
            accept={accept}
            disabled={disabled}
            items={items}
            multiple={multiple}
            prompt={prompt}
            onAddFiles={(files) =>
              multiple ? input.onChange(items.concat(files)) : input.onChange(files[0])
            }
            onDelete={(index) => {
              if (!multiple) {
                input.onChange(undefined)
                return
              }
              const next = items.slice()
              next.splice(index, 1)
              input.onChange(next)
            }}
          />
        )
      }}
    </Field>
  )
}
