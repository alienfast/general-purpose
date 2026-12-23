/**
 * Scaffolding shared by Attachments' spec and behavior story files: the attachment fixture builder, the file-input
 * locator, the stateful multi- and single-file story wrappers, and the title-less meta base each file spreads under its
 * own literal `title`. The name deliberately misses main.ts's story globs, so nothing here indexes as a story — see
 * .claude/rules/storybook.md § File placement and format.
 */
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import type { Meta } from '@storybook/nextjs-vite'
import { useRef, useState } from 'react'
import { Attachments, type AttachmentsProps, type PersistedAttachment } from './Attachments.tsx'

export const att = (id: number, filename: string): PersistedAttachment => ({
  attachment: { filename, url: `https://example.com/files/${filename}` },
  id,
})

export const fileInput = (canvasElement: HTMLElement): HTMLInputElement => {
  const input = canvasElement.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('no file input rendered')
  return input
}

export const PDF_ONLY: AttachmentsProps['accept'] = { 'application/pdf': ['.pdf'] }

export const pdf = (name: string) => new File(['a'], name, { type: 'application/pdf' })
export const png = (name: string) => new File(['a'], name, { type: 'image/png' })

/**
 * Drops files on the dropzone through a real `DataTransfer` — react-dropzone reads the event via `file-selector`, so
 * a plain `{ dataTransfer: {...} }` object literal never fires `onDrop`.
 */
export const dropFiles = (canvasElement: HTMLElement, ...files: File[]) => {
  const dropzone = fileInput(canvasElement).parentElement
  if (!dropzone) throw new Error('file input has no dropzone parent')
  const dataTransfer = new DataTransfer()
  for (const file of files) dataTransfer.items.add(file)
  dropzone.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }))
}

export const sample: PersistedAttachment[] = [
  att(1, 'report.pdf'),
  att(2, 'agreement.docx'),
  att(3, 'summary.xlsx'),
]

const maxId = (items: PersistedAttachment[]) =>
  items.reduce((max, item) => (typeof item.id === 'number' ? Math.max(max, item.id) : max), 0)

/** Mints row ids above every id the fixture holds, so a row added after a delete never repeats one. Call it outside a state updater: updaters run twice. */
export const useRowIds = (items: PersistedAttachment[]) => {
  const next = useRef(maxId(items) + 1)
  return () => next.current++
}

export interface StoryArgs {
  attachments: PersistedAttachment[]
  disabled?: boolean
  accept?: AttachmentsProps['accept']
}

/**
 * Stateful wrapper so the formless instant flow is exercised end-to-end without a backend: onUpload appends and
 * onDelete removes from local state, as a mutation and the refetch behind it would in a host application.
 */
export function AttachmentsStory({ accept, attachments, disabled }: StoryArgs) {
  const [items, setItems] = useState(attachments)
  const mintId = useRowIds(attachments)
  return (
    <Attachments
      accept={accept}
      attachments={items}
      disabled={disabled}
      onDelete={(id) => setItems((prev) => prev.filter((item) => item.id !== id))}
      onUpload={(files) => {
        const added = files.map((file) => att(mintId(), file.name))
        setItems((prev) => [...prev, ...added])
      }}
    />
  )
}

/**
 * Single-file instant mode: a scalar `attachment` + single-file `onUpload(file)`, which replaces the file. The
 * discriminated `multiple={false}` forbids the array props at the type level.
 */
export function AttachmentsSingleStory({
  accept,
  attachment: initial,
}: {
  accept?: AttachmentsProps['accept']
  attachment: PersistedAttachment | null
}) {
  const [attachment, setAttachment] = useState<PersistedAttachment | null>(initial)
  const mintId = useRowIds(initial ? [initial] : [])
  return (
    <Attachments
      accept={accept}
      attachment={attachment}
      multiple={false}
      onDelete={() => setAttachment(null)}
      onUpload={(file) => setAttachment(att(mintId(), file.name))}
    />
  )
}

export const attachmentsMeta = {
  args: { attachments: sample },
  component: AttachmentsStory,
  parameters: Chromatic.options('lg', {}),
} satisfies Meta<typeof AttachmentsStory>
