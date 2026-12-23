/**
 * Scaffolding shared by Attachments' spec and behavior story files: the attachment fixture builder, the file-input
 * locator, the stateful multi- and single-file story wrappers, and the title-less meta base each file spreads under its
 * own literal `title`. The name deliberately misses main.ts's story globs, so nothing here indexes as a story — see
 * .claude/rules/storybook.md § Story taxonomy.
 */
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import type { Meta } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { Attachments, type AttachmentsProps } from './Attachments.tsx'
import type { PersistedAttachment } from './AttachmentsBody.tsx'

export const att = (id: number, filename: string): PersistedAttachment => ({
  attachment: { filename, url: `https://example.com/files/${filename}` },
  id,
})

export const fileInput = (canvasElement: HTMLElement): HTMLInputElement => {
  const input = canvasElement.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('no file input rendered')
  return input
}

export const sample: PersistedAttachment[] = [
  att(1, 'report.pdf'),
  att(2, 'agreement.docx'),
  att(3, 'summary.xlsx'),
]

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
  return (
    <Attachments
      accept={accept}
      attachments={items}
      disabled={disabled}
      onDelete={(id) => setItems((prev) => prev.filter((item) => item.id !== id))}
      onUpload={(files) =>
        setItems((prev) => [
          ...prev,
          ...files.map((file, i) => att(prev.length + i + 1, file.name)),
        ])
      }
    />
  )
}

/**
 * Single-file instant mode: a scalar `attachment` + single-file `onUpload(file)`; the dropzone hides once one file is
 * present (delete to replace). The discriminated `multiple={false}` forbids the array props at the type level.
 */
export function AttachmentsSingleStory({
  accept,
  attachment: initial,
}: {
  accept?: AttachmentsProps['accept']
  attachment: PersistedAttachment | null
}) {
  const [attachment, setAttachment] = useState<PersistedAttachment | null>(initial)
  return (
    <Attachments
      accept={accept}
      attachment={attachment}
      multiple={false}
      onDelete={() => setAttachment(null)}
      onUpload={(file) => setAttachment(att(1, file.name))}
    />
  )
}

export const attachmentsMeta = {
  args: { attachments: sample },
  component: AttachmentsStory,
  parameters: Chromatic.options('lg', {}),
} satisfies Meta<typeof AttachmentsStory>
