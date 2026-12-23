/**
 * Assertion tests for Attachments, no Chromatic snapshots; visual states live in Attachments.stories.tsx.
 */

import { Button } from '@alienfast/ui/button/Button'
import { eventBus } from '@alienfast/ui/EventBus'
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { requireElement } from '@alienfast/ui/test/requireElement'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import { Stack } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { AttachmentActionError, type AttachmentActionSeverity } from './AttachmentActionError.ts'
import {
  AttachmentsSingleStory,
  type AttachmentsStory,
  att,
  attachmentsMeta,
  dropFiles,
  fileInput,
  PDF_ONLY,
  pdf,
  png,
  sample,
  useRowIds,
} from './Attachments.stories.shared.tsx'
import { Attachments, type PersistedAttachment } from './Attachments.tsx'

const meta = {
  ...attachmentsMeta,
  // A write a failed play left held must not answer the next story's `releaseHeld`.
  beforeEach: () => {
    releaseHeldWrite = undefined
    settleHeldWrite = undefined
  },
  parameters: { ...attachmentsMeta.parameters, ...Chromatic.behavior },
  title: 'form/file/Attachments',
} satisfies Meta<typeof AttachmentsStory>

export default meta
type Story = StoryObj<typeof meta>

/** The drop was refused whole: its banner shows and no row was added. */
const expectRefused = async (canvasElement: HTMLElement, banner: string) => {
  const canvas = within(canvasElement)
  await waitFor(() => expect(canvas.getByText(banner)).toBeInTheDocument())
  expect(canvas.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
}

/** Deleting a row removes it immediately (instant), no submit. */
export const DeleteRemovesRow: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const deleteButtons = await canvas.findAllByRole('button', { name: 'Delete' })
    const initial = deleteButtons.length
    await userEvent.click(deleteButtons[0])
    await waitFor(() =>
      expect(canvas.queryAllByRole('button', { name: 'Delete' }).length).toBe(initial - 1),
    )
  },
}

/**
 * Single-file mode: a multi-file drag is rejected with an inline error (not a silent no-op). The native file picker
 * can't pick >1 (no `multiple` attr), but the OS lets you *drag* several.
 *
 * Asserting that *neither* file was added is the load-bearing half, and it now pins **our** suppression rather than
 * the library's: react-dropzone v20 rejects only the over-limit files and hands the in-limit one through as
 * accepted, so `AttachmentsBody` discards the batch itself. Without that, one file uploads while the banner claims
 * only one is allowed.
 */
export const SingleRejectsMultipleFiles: Story = {
  play: async ({ canvasElement }) => {
    dropFiles(canvasElement, pdf('one.pdf'), pdf('two.pdf'))
    await expectRefused(canvasElement, 'Only one file allowed')
  },
  render: () => <AttachmentsSingleStory attachment={null} />,
}

/**
 * A file the browser left typeless is still admitted by a MIME-keyed `accept` map, two ways over: `file-selector`
 * back-fills `type` from the extension, and the accept attribute carries the declared extensions beside the MIME keys
 * (`application/pdf,.pdf`), which `attr-accept` matches by filename suffix. Constructing the File with an empty `type`
 * is the point — file-selector v4 moved the full extension→MIME table behind a subpath export and bundles only a
 * common subset by default, so this pins that a declared extension still resolves.
 */
export const AcceptsDeclaredExtension: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    dropFiles(canvasElement, new File(['a'], 'one.pdf'))
    await waitFor(() => expect(canvas.getByText('one.pdf')).toBeInTheDocument())
    expect(canvas.queryByText('Unsupported file type')).not.toBeInTheDocument()
    expect(canvas.queryByText('Only one file allowed')).not.toBeInTheDocument()
  },
  render: () => <AttachmentsSingleStory accept={PDF_ONLY} attachment={null} />,
}

/** The other side of the accept map: a type it doesn't declare is rejected inline and adds no row. */
export const RejectsUndeclaredType: Story = {
  play: async ({ canvasElement }) => {
    dropFiles(canvasElement, png('shot.png'))
    await expectRefused(canvasElement, 'Unsupported file type')
  },
  render: () => <AttachmentsSingleStory accept={PDF_ONLY} attachment={null} />,
}

/**
 * Multi-file mode has no limit, so a two-file drag adds both with no banner. This is what pins the
 * every-multi-file-drop-suppresses mutation — a guard that dropped accepted files on every multi-file drop would
 * fail here rather than silently over-suppressing.
 */
export const MultipleAcceptsSeveral: Story = {
  args: { accept: PDF_ONLY, attachments: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    dropFiles(canvasElement, pdf('one.pdf'), pdf('two.pdf'))
    await waitFor(() => expect(canvas.getByText('one.pdf')).toBeInTheDocument())
    expect(canvas.getByText('two.pdf')).toBeInTheDocument()
    expect(canvas.queryByText('Only one file allowed')).not.toBeInTheDocument()
    expect(canvas.queryByText('Unsupported file type')).not.toBeInTheDocument()
  },
}

/**
 * Multi-file mode, one valid file alongside one rejected one: the valid file is still added and the banner reads
 * "Unsupported file type", never "Only one file allowed" — the over-limit guard is scoped to single-file mode
 * (`!multiple`), so a mixed drop here never trips it. This is what pins that scoping — a guard that dropped
 * accepted files on any rejection (regardless of `multiple`) would fail here by losing `one.pdf`.
 */
export const MultiplePartialAcceptKeepsValid: Story = {
  args: { accept: PDF_ONLY, attachments: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    dropFiles(canvasElement, pdf('one.pdf'), png('shot.png'))
    await waitFor(() => expect(canvas.getByText('one.pdf')).toBeInTheDocument())
    expect(canvas.getByText('Unsupported file type')).toBeInTheDocument()
    expect(canvas.queryByText('Only one file allowed')).not.toBeInTheDocument()
  },
}

/**
 * Single-file mode, one valid file alongside one rejected one: react-dropzone v20 admits the lone valid file (no
 * `too-many-files` error — the surplus was already rejected for its type), so the over-limit guard has to key on
 * the drop's own file count rather than that error code. This is what pins that: a guard keyed on `too-many-files`
 * would miss this drop and silently attach `one.pdf` while the banner (wrongly) reads "Unsupported file type".
 */
export const SingleRejectsMixedDrop: Story = {
  play: async ({ canvasElement }) => {
    dropFiles(canvasElement, pdf('one.pdf'), png('shot.png'))
    await expectRefused(canvasElement, 'Only one file allowed')
  },
  render: () => <AttachmentsSingleStory accept={PDF_ONLY} attachment={null} />,
}

/**
 * Single-file mode, two files that are *both* the wrong type: the guard counts the whole drop, so the banner reads
 * "Only one file allowed" even though neither file would have been accepted on its own. Cardinality is the first
 * thing the user has to fix, and it's the only message a count-based guard can honestly give — a guard that fell
 * back to the type message here would be reporting the second problem while the first still stands.
 */
export const SingleRejectsMultipleWrongType: Story = {
  play: async ({ canvasElement }) => {
    dropFiles(canvasElement, png('shot.png'), png('logo.png'))
    await expectRefused(canvasElement, 'Only one file allowed')
    expect(within(canvasElement).queryByText('Unsupported file type')).not.toBeInTheDocument()
  },
  render: () => <AttachmentsSingleStory accept={PDF_ONLY} attachment={null} />,
}

type UnmountTiming = 'none' | 'committed' | 'scheduled' | 'afterPaint'

interface FailureCase {
  message: string
  /** Absent throws a plain `Error`, which `Attachments` must treat as an error. */
  severity?: AttachmentActionSeverity
  testId: string
}

const PLAIN_FAILURE: FailureCase = { message: 'Plain failure', testId: 'plain' }
const WARNING_FAILURE: FailureCase = {
  message: 'Unconfirmed failure',
  severity: 'warning',
  testId: 'warning',
}
const FAILURES = [PLAIN_FAILURE, WARNING_FAILURE]

const groupTestId = (timing: UnmountTiming, failure: FailureCase) => `${timing}-${failure.testId}`

/**
 * An `Attachments` whose upload fails after a microtask. `committed` unmounts it with flushSync before the rejection settles, so `mounted.current` is already
 * false in `Attachments`' catch; `scheduled` only schedules the unmount, so the rejection's `setError` can land in the same commit as it. The group outlives
 * the unmount and records whether the file input was still in the DOM when the action threw, which is how a play knows which of the two paths it reached.
 * `afterPaint` leaves the unmount to a Close button, which the play presses once the inline alert has painted.
 */
function FailingUploadHost({ failure, unmount }: { failure: FailureCase; unmount: UnmountTiming }) {
  const [open, setOpen] = useState(true)
  const group = useRef<HTMLDivElement>(null)
  const onUpload = async () => {
    if (unmount === 'committed') flushSync(() => setOpen(false))
    else if (unmount === 'scheduled') setOpen(false)
    await Promise.resolve()
    if (group.current) {
      group.current.dataset.mountedAtThrow = String(
        group.current.querySelector('input[type="file"]') !== null,
      )
    }
    throw failure.severity
      ? new AttachmentActionError(failure.message, failure.severity)
      : new Error(failure.message)
  }
  return (
    <Stack data-testid={groupTestId(unmount, failure)} ref={group}>
      {unmount === 'afterPaint' && <Button onClick={() => setOpen(false)}>Close</Button>}
      {open && (
        <Attachments accept={PDF_ONLY} attachments={[]} onDelete={() => {}} onUpload={onUpload} />
      )}
    </Stack>
  )
}

function FailingUploadHosts({ timings }: { timings: UnmountTiming[] }) {
  return (
    <Stack>
      {timings.flatMap((timing) =>
        FAILURES.map((failure) => (
          <FailingUploadHost
            failure={failure}
            key={groupTestId(timing, failure)}
            unmount={timing}
          />
        )),
      )}
    </Stack>
  )
}

const uploadPdfInto = (group: HTMLElement) => userEvent.upload(fileInput(group), pdf('one.pdf'))

const noop = () => {}

const alertOf = (group: HTMLElement, text: string) =>
  requireElement(
    within(group).getByText(text).closest<HTMLElement>('.MuiAlert-root'),
    `the alert reading "${text}"`,
  )

/**
 * A failed action's severity reaches the inline alert: a plain `Error` renders at error and an `AttachmentActionError` at the severity it carries. Two hosts
 * of one mount, a step each. MUI's Alert carries `MuiAlert-color<Severity>`; `.closest` rather than `getByRole('alert')` because the body can render two
 * alerts. The last step drops a wrong-type file beside the warning alert: the drop's own rejection alert stays at error, so the severity reaches only the
 * failure.
 */
export const FailureSeverityInline: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)
    for (const failure of FAILURES) {
      await step(failure.testId, async () => {
        const group = canvas.getByTestId(groupTestId('none', failure))
        await uploadPdfInto(group)
        const expectedClass =
          failure.severity === 'warning' ? 'MuiAlert-colorWarning' : 'MuiAlert-colorError'
        await waitFor(() => expect(alertOf(group, failure.message)).toHaveClass(expectedClass))
      })
    }
    await step('a drop rejection beside the warning stays an error', async () => {
      const group = canvas.getByTestId(groupTestId('none', WARNING_FAILURE))
      dropFiles(group, png('shot.png'))
      await waitFor(() =>
        expect(alertOf(group, 'Unsupported file type')).toHaveClass('MuiAlert-colorError'),
      )
      expect(alertOf(group, WARNING_FAILURE.message)).toHaveClass('MuiAlert-colorWarning')
    })
  },
  render: () => <FailingUploadHosts timings={['none']} />,
}

/**
 * The same severities once the component is gone, over the bus, under both orderings of the unmount against the rejection. `committed`: the unmount lands
 * before the rejection settles, so `Attachments`' catch emits directly. `scheduled`: the unmount is only scheduled when the rejection settles, so
 * `mounted.current` still reads true, the `setError` can be discarded with the commit, and the cleanup effect's backstop emits the staged failure. The bus
 * message is the same either way, so each group's DOM state at throw time is what pins the path its step reached. `afterPaint` is the other side: a failure
 * that already painted inline is not announced a second time when the host closes.
 */
export const FailureSeverityAfterUnmount: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)
    const listener = fn()
    const subscription = eventBus.subscribe('notification', listener)
    try {
      for (const timing of ['committed', 'scheduled'] as const) {
        for (const failure of FAILURES) {
          await step(groupTestId(timing, failure), async () => {
            // The two timings emit the same messages, so an earlier step's call must not satisfy this one.
            listener.mockClear()
            const group = canvas.getByTestId(groupTestId(timing, failure))
            await uploadPdfInto(group)
            await waitFor(() =>
              expect(listener).toHaveBeenCalledWith({
                message: failure.message,
                severity: failure.severity ?? 'error',
              }),
            )
            // Without the unmount the failure would land inline, and the bus assertion above could not tell.
            expect(group.querySelector('input[type="file"]')).toBeNull()
            expect(group.dataset.mountedAtThrow).toBe(String(timing === 'scheduled'))
          })
        }
      }
      for (const failure of FAILURES) {
        await step(groupTestId('afterPaint', failure), async () => {
          listener.mockClear()
          const group = canvas.getByTestId(groupTestId('afterPaint', failure))
          await uploadPdfInto(group)
          await waitFor(() => expect(alertOf(group, failure.message)).toBeInTheDocument())
          expect(group.dataset.mountedAtThrow).toBe('true')
          await userEvent.click(within(group).getByRole('button', { name: 'Close' }))
          await waitFor(() => expect(group.querySelector('input[type="file"]')).toBeNull())
          // The cleanup that would announce a staged failure ran in the commit that removed the input.
          expect(listener).not.toHaveBeenCalled()
        })
      }
    } finally {
      subscription.remove()
    }
  },
  render: () => <FailingUploadHosts timings={['committed', 'scheduled', 'afterPaint']} />,
}

const WAITING = 'Waiting for the attachments to update…'

/** Applies the write the play is holding; set when a held story's `onDelete` / `onUpload` is called, cleared by `releaseHeld`. */
let releaseHeldWrite: (() => void) | undefined
/** Settles the held write's promise, which `Attachments` awaits before it stops being pending; set once the write is applied. */
let settleHeldWrite: (() => void) | undefined

/**
 * Applies the held write, then settles it in the same batch — or leaves it pending with `settle: false`, as a cache update that lands before the mutation
 * resolves does.
 */
const releaseHeld = ({ settle = true }: { settle?: boolean } = {}) => {
  if (releaseHeldWrite === undefined) throw new Error('expected a write to have been requested')
  const release = releaseHeldWrite
  releaseHeldWrite = undefined
  release()
  if (settle) settleHeld()
}

const settleHeld = () => {
  if (settleHeldWrite === undefined) throw new Error('expected a write to have been applied')
  const settle = settleHeldWrite
  settleHeldWrite = undefined
  settle()
}

/** The row's Delete by the filename it shows. A held Delete's accessible name is the wait, so the lookup cannot go by role and name. */
const deleteButton = (canvasElement: HTMLElement, filename: string) =>
  requireElement(
    within(canvasElement)
      .getByText(filename)
      .closest('li')
      ?.querySelector<HTMLElement>('[data-attachment-delete]'),
    `${filename}'s Delete`,
  )

const expectRowGone = (canvasElement: HTMLElement, filename: string) =>
  waitFor(() => expect(within(canvasElement).queryByText(filename)).toBeNull())

/** A held Delete is `aria-disabled` rather than `disabled`, so it keeps focus; `toBeEnabled` cannot tell the two states apart. */
const expectHeld = (button: HTMLElement) => {
  expect(button).toHaveAttribute('aria-disabled', 'true')
  expect(button).toHaveAccessibleName(WAITING)
}

const expectReady = (button: HTMLElement) => {
  expect(button).not.toHaveAttribute('aria-disabled')
  expect(button).toHaveAccessibleName('Delete')
}

const dropzoneRoot = (canvasElement: HTMLElement) =>
  requireElement(fileInput(canvasElement).parentElement, 'the dropzone root')

/**
 * `AttachmentsStory` whose deletes and uploads stay in flight until the play releases them. `deleteFails` rejects the
 * held delete instead of removing the row; `claimsFocusOnRemoval` renders an input that takes focus in the commit that
 * removes a row.
 */
function HeldWriteStory({
  claimsFocusOnRemoval = false,
  deleteFails = false,
  initial = sample,
}: {
  claimsFocusOnRemoval?: boolean
  deleteFails?: boolean
  initial?: PersistedAttachment[]
}) {
  const [items, setItems] = useState(initial)
  const mintId = useRowIds(initial)
  return (
    <>
      {claimsFocusOnRemoval && <FocusStealingSibling items={items} />}
      <Attachments
        attachments={items}
        onDelete={(id) =>
          new Promise<void>((resolve, reject) => {
            releaseHeldWrite = () => {
              if (deleteFails) {
                reject(new Error('Delete failed'))
                return
              }
              setItems((prev) => prev.filter((item) => item.id !== id))
              settleHeldWrite = resolve
            }
          })
        }
        onUpload={(files) =>
          new Promise<void>((resolve) => {
            releaseHeldWrite = () => {
              const added = files.map((file) => att(mintId(), file.name))
              setItems((prev) => [...prev, ...added])
              settleHeldWrite = resolve
            }
          })
        }
      />
    </>
  )
}

/** Single-file mode with a delete held in flight: the dropzone stays mounted through the commit that removes the file. */
function HeldSingleDeleteStory() {
  const [attachment, setAttachment] = useState<PersistedAttachment | null>(sample[0] ?? null)
  const mintId = useRowIds(sample)
  return (
    <Attachments
      attachment={attachment}
      multiple={false}
      onDelete={() =>
        new Promise<void>((resolve) => {
          releaseHeldWrite = () => {
            setAttachment(null)
            settleHeldWrite = resolve
          }
        })
      }
      onUpload={(file) => setAttachment(att(mintId(), file.name))}
    />
  )
}

/** Moves focus to the input beside it in the layout effect that runs before `Attachments`' own, i.e. in the same commit that removes a row. */
function FocusStealingSibling({ items }: { items: unknown[] }) {
  const input = useRef<HTMLInputElement>(null)
  const previous = useRef(items.length)
  useLayoutEffect(() => {
    if (items.length < previous.current) input.current?.focus()
    previous.current = items.length
  })
  return <input aria-label="elsewhere" ref={input} />
}

/** Focuses a row's Delete, presses Enter, and waits for the held write to hold it. Returns the Delete. */
async function startHeldDelete(canvasElement: HTMLElement, filename: string) {
  const del = await waitFor(() => deleteButton(canvasElement, filename))
  del.focus()
  expect(document.activeElement).toBe(del)
  await userEvent.keyboard('{Enter}', stopWhenDetached(canvasElement))
  await waitFor(() => expectHeld(deleteButton(canvasElement, filename)))
  return del
}

/**
 * Every write holds every row's Delete (one `pending` flag covers uploads and deletes), so each names the wait rather than the action, keeps its focus and
 * ignores a press. When the row is then removed, focus passes to the Delete now at its position rather than falling to the page.
 */
export const DeleteInFlightDescribesWait: Story = {
  play: async ({ canvasElement, step }) => {
    await step('delete and hold the write', async () => {
      const del = await startHeldDelete(canvasElement, 'report.pdf')
      expect(document.activeElement).toBe(del)
      expectHeld(deleteButton(canvasElement, 'agreement.docx'))
    })

    await step('a press on a held Delete starts no second write', async () => {
      const held = releaseHeldWrite
      await userEvent.click(deleteButton(canvasElement, 'agreement.docx'))
      // Compared outside `expect`: Storybook's instrumented `expect` does not hand a function through by identity.
      expect(releaseHeldWrite === held).toBe(true)
      deleteButton(canvasElement, 'report.pdf').focus()
    })

    await step('the row goes while the write is pending; focus moves to the next row', async () => {
      releaseHeld({ settle: false })
      await expectRowGone(canvasElement, 'report.pdf')
      const next = deleteButton(canvasElement, 'agreement.docx')
      expectHeld(next)
      await waitFor(() => expect(document.activeElement).toBe(next))
    })

    await step('the write settles; Delete is the action again and keeps focus', async () => {
      settleHeld()
      await waitFor(() => expectReady(deleteButton(canvasElement, 'agreement.docx')))
      expect(within(canvasElement).getAllByRole('button', { name: 'Delete' })).toHaveLength(
        sample.length - 1,
      )
      expect(document.activeElement).toBe(deleteButton(canvasElement, 'agreement.docx'))
    })
  },
  render: () => <HeldWriteStory />,
}

/** Deleting the last row hands focus to the previous row's Delete, since no row now occupies the deleted position. */
export const DeleteLastRowFocusesPrevious: Story = {
  play: async ({ canvasElement }) => {
    await startHeldDelete(canvasElement, 'summary.xlsx')
    releaseHeld()
    await expectRowGone(canvasElement, 'summary.xlsx')
    await waitFor(() =>
      expect(document.activeElement).toBe(deleteButton(canvasElement, 'agreement.docx')),
    )
    expectReady(deleteButton(canvasElement, 'agreement.docx'))
  },
  render: () => <HeldWriteStory />,
}

/** Deleting the only row hands focus to the dropzone, the one control left. */
export const DeleteOnlyRowFocusesDropzone: Story = {
  play: async ({ canvasElement }) => {
    await startHeldDelete(canvasElement, 'report.pdf')
    releaseHeld()
    await expectRowGone(canvasElement, 'report.pdf')
    await waitFor(() => expect(document.activeElement).toBe(dropzoneRoot(canvasElement)))
  },
  render: () => <HeldWriteStory initial={sample.slice(0, 1)} />,
}

/** Single-file mode: the dropzone is already mounted when the file goes, and focus still reaches it. */
export const DeleteSingleFileFocusesDropzone: Story = {
  play: async ({ canvasElement }) => {
    await startHeldDelete(canvasElement, 'report.pdf')
    releaseHeld()
    await expectRowGone(canvasElement, 'report.pdf')
    await waitFor(() => expect(document.activeElement).toBe(dropzoneRoot(canvasElement)))
  },
  render: () => <HeldSingleDeleteStory />,
}

/** Focus that left the row before the write settled is not pulled back when the row is removed. */
export const DeleteDoesNotStealFocusThatMovedAway: Story = {
  play: async ({ canvasElement, step }) => {
    await startHeldDelete(canvasElement, 'report.pdf')

    await step('focus leaves for the page', async () => {
      const focused = document.activeElement
      if (!(focused instanceof HTMLElement)) throw new Error('expected a focused element')
      focused.blur()
      expect(document.activeElement).toBe(document.body)
    })

    await step('release; focus stays where the user put it', async () => {
      releaseHeld()
      await expectRowGone(canvasElement, 'report.pdf')
      await waitFor(() => {
        for (const button of within(canvasElement).getAllByRole('button', { name: 'Delete' })) {
          expectReady(button)
        }
      })
      expect(document.activeElement).toBe(document.body)
    })
  },
  render: () => <HeldWriteStory />,
}

/** Focus another control claimed in the same commit that removed the row is not taken back. */
export const DeleteDoesNotStealFocusClaimedInTheSameCommit: Story = {
  play: async ({ canvasElement }) => {
    await startHeldDelete(canvasElement, 'report.pdf')
    releaseHeld()
    await expectRowGone(canvasElement, 'report.pdf')
    await waitFor(() =>
      expect(document.activeElement).toBe(within(canvasElement).getByLabelText('elsewhere')),
    )
  },
  render: () => <HeldWriteStory claimsFocusOnRemoval />,
}

/** A delete that fails leaves the row in place, and focus returns to its Delete rather than being moved on. */
export const DeleteFailureKeepsFocusOnItsRow: Story = {
  play: async ({ canvasElement }) => {
    const del = await startHeldDelete(canvasElement, 'report.pdf')
    releaseHeld({ settle: false })
    await waitFor(() => expectReady(deleteButton(canvasElement, 'report.pdf')))
    await waitFor(() => expect(document.activeElement).toBe(del))
    expect(within(canvasElement).getAllByRole('button', { name: 'Delete' })).toHaveLength(
      sample.length,
    )
  },
  render: () => <HeldWriteStory deleteFails />,
}

/**
 * An upload in flight disables the dropzone, which react-dropzone takes out of the tab order — so the root that a
 * keyboard user picked the file from would lose focus mid-write. It keeps focus, names the wait instead of the
 * upload, and goes back to its prompt once the write settles.
 */
export const UploadInFlightKeepsDropzoneFocus: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)
    const root = await waitFor(() => dropzoneRoot(canvasElement))

    await step('focus the dropzone and upload a file', async () => {
      root.focus()
      expect(document.activeElement).toBe(root)
      dropFiles(canvasElement, pdf('late.pdf'))
      await waitFor(() => expect(root).toHaveAttribute('aria-disabled', 'true'))
    })

    await step('the write is held; the dropzone keeps focus and names the wait', async () => {
      expect(document.activeElement).toBe(root)
      expect(root).toHaveAttribute('tabindex', '0')
      expect(root).toHaveAttribute('role', 'button')
      expect(root).toHaveAccessibleName(WAITING)
      expect(canvas.queryByText('Drag and drop additional files')).not.toBeInTheDocument()
    })

    await step('release it; the prompt returns and focus is still on the dropzone', async () => {
      releaseHeld()
      await waitFor(() => expect(canvas.getByText('late.pdf')).toBeInTheDocument())
      await waitFor(() => expect(root).not.toHaveAttribute('aria-disabled'))
      expect(document.activeElement).toBe(root)
      expect(root).toHaveAccessibleName('Drag and drop additional files')
      expect(root).toHaveAttribute('role', 'button')
      expect(within(root).getByText('Drag and drop additional files')).toBeInTheDocument()
    })
  },
  render: () => <HeldWriteStory />,
}

/** Single-file mode keeps the dropzone beside the file: a drop replaces the file, and the dropzone keeps the focus it had through the add. */
export const SingleDropReplacesFile: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const root = dropzoneRoot(canvasElement)
    expect(
      within(root).getByText('Drag and drop a file to replace the current one'),
    ).toBeInTheDocument()
    root.focus()
    dropFiles(canvasElement, pdf('new.pdf'))
    await waitFor(() => expect(canvas.getByText('new.pdf')).toBeInTheDocument())
    expect(canvas.queryByText('report.pdf')).not.toBeInTheDocument()
    expect(canvas.getAllByRole('button', { name: 'Delete' })).toHaveLength(1)
    await waitFor(() => expect(root).not.toHaveAttribute('aria-disabled'))
    expect(document.activeElement).toBe(root)
  },
  render: () => <AttachmentsSingleStory attachment={att(1, 'report.pdf')} />,
}

/** A rejection named `AbortError` is a cancelled write, not a failure: nothing paints inline and nothing reaches the bus. */
export const AbortErrorIsNotAFailure: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const listener = fn()
    const subscription = eventBus.subscribe('notification', listener)
    try {
      await userEvent.upload(fileInput(canvasElement), pdf('one.pdf'))
      const root = dropzoneRoot(canvasElement)
      await waitFor(() => expect(root).not.toHaveAttribute('aria-disabled'))
      expect(canvas.queryByRole('alert')).not.toBeInTheDocument()
      expect(listener).not.toHaveBeenCalled()
    } finally {
      subscription.remove()
    }
  },
  render: () => (
    <Attachments
      attachments={[]}
      onDelete={noop}
      onUpload={() => Promise.reject(new DOMException('cancelled', 'AbortError'))}
    />
  ),
}

/** An error from another copy of the package carries the same name and `severity`, and is honored without being an `instanceof` of this copy's class. */
export const ActionErrorFromAnotherCopyKeepsSeverity: Story = {
  play: async ({ canvasElement }) => {
    const group = within(canvasElement)
    await userEvent.upload(fileInput(canvasElement), pdf('one.pdf'))
    await waitFor(() =>
      expect(alertOf(canvasElement, 'Unconfirmed elsewhere')).toHaveClass('MuiAlert-colorWarning'),
    )
    expect(group.getAllByRole('alert')).toHaveLength(1)
  },
  render: () => (
    <Attachments
      attachments={[]}
      onDelete={noop}
      onUpload={() =>
        Promise.reject(
          Object.assign(new Error('Unconfirmed elsewhere'), {
            name: 'AttachmentActionError',
            severity: 'warning',
          }),
        )
      }
    />
  ),
}

let deleteWrites = 0

/**
 * `pending` is state, so a second Delete press landing before the render that shows it still finds the Delete ready and reaches `run`. Two presses in one
 * task are that case; the second must not start a write while the first is in flight.
 */
export const SecondDeleteBeforePendingRendersStartsNoWrite: Story = {
  beforeEach: () => {
    deleteWrites = 0
  },
  play: async ({ canvasElement }) => {
    const button = await waitFor(() => deleteButton(canvasElement, 'report.pdf'))
    button.click()
    button.click()
    await waitFor(() => expectHeld(deleteButton(canvasElement, 'report.pdf')))
    expect(deleteWrites).toBe(1)
  },
  render: () => (
    <Attachments
      attachments={sample}
      onDelete={() => {
        deleteWrites += 1
        return new Promise<void>(() => {})
      }}
      onUpload={noop}
    />
  ),
}
