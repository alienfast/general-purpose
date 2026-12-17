/**
 * Pins where keyboard focus lands when a `ControlledDialog` swaps between two open content modes. The swap unmounts the focused control, and MUI's focus
 * trap would recover onto its unnamed `.MuiDialog-container`; the house `Dialog` instead puts focus on its own Paper, named by the content's title, unless
 * the new content has already focused one of its own controls. That mechanism is owned and pinned by `Dialog.behavior.stories.tsx`; these arms are its
 * wiring through `ControlledDialog`'s mode swap.
 *
 * No spec sibling: this file asserts focus only.
 */
import Button from '@mui/material/Button'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import TextField from '@mui/material/TextField'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, screen, userEvent, waitFor } from 'storybook/test'
import { Chromatic } from '../test/Chromatic.ts'
import { ControlledDialog } from './ControlledDialog.tsx'
import { type DialogControl, useDialogManager } from './useDialogManager.ts'

const ENTITY_ID = 1

const ViewEntityContent = ({ entityId, openEdit }: DialogControl) => (
  <>
    <DialogTitle>View Entity</DialogTitle>
    <DialogContent>Read-only details</DialogContent>
    <DialogActions>
      <Button onClick={() => openEdit(entityId)}>Edit</Button>
    </DialogActions>
  </>
)

const EditEntityBody = ({
  autoFocus,
  cancel,
}: Pick<DialogControl, 'cancel'> & { autoFocus: boolean }) => (
  <>
    <DialogTitle>Edit Entity</DialogTitle>
    <DialogContent>
      <TextField autoFocus={autoFocus} label="Name" />
    </DialogContent>
    <DialogActions>
      <Button color="inherit" onClick={cancel}>
        Cancel
      </Button>
      <Button>Save</Button>
    </DialogActions>
  </>
)

const EditEntityContent = ({ cancel }: DialogControl) => (
  <EditEntityBody autoFocus={false} cancel={cancel} />
)

const AutoFocusedEditEntityContent = ({ cancel }: DialogControl) => (
  <EditEntityBody autoFocus cancel={cancel} />
)

interface SwappingDialogProps {
  /** Whether the edit content focuses its own control as it mounts. */
  editAutoFocuses: boolean
}

const SwappingDialog = ({ editAutoFocuses }: SwappingDialogProps) => {
  const manager = useDialogManager({ id: 'ControlledDialogStory' })
  return (
    <>
      <Button onClick={() => manager.openView(ENTITY_ID)}>Open entity</Button>
      <ControlledDialog
        {...manager}
        EditContent={editAutoFocuses ? AutoFocusedEditEntityContent : EditEntityContent}
        ViewContent={ViewEntityContent}
      />
    </>
  )
}

const meta = {
  args: { editAutoFocuses: false },
  component: SwappingDialog,
  parameters: Chromatic.behavior,
  title: 'ui/dialog/ControlledDialog',
} satisfies Meta<typeof SwappingDialog>

export default meta
type Story = StoryObj<typeof meta>

const openViewDialog = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Open entity' }), {
    pointerEventsCheck: 0,
  })
  await screen.findByRole('dialog', { name: 'View Entity' })
}

const swapToEdit = async () => {
  await openViewDialog()
  await userEvent.click(await screen.findByRole('button', { name: 'Edit' }), {
    pointerEventsCheck: 0,
  })
}

const expectFocusOnNamedDialog = async (name: string) => {
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('dialog', { name })))
}

export const ViewToEditSwapFocusesTheEditDialog: Story = {
  play: async () => {
    await swapToEdit()
    await expectFocusOnNamedDialog('Edit Entity')

    await userEvent.tab()
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus())
  },
}

export const EditToViewCancelFocusesTheViewDialog: Story = {
  play: async () => {
    await swapToEdit()
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }), {
      pointerEventsCheck: 0,
    })
    await screen.findByRole('dialog', { name: 'View Entity' })
    await expectFocusOnNamedDialog('View Entity')

    await userEvent.tab()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus())
  },
}

export const SwapLeavesAnAutoFocusedControlFocused: Story = {
  args: { editAutoFocuses: true },
  play: async () => {
    await swapToEdit()
    const name = await screen.findByRole('textbox', { name: 'Name' })
    await waitFor(() => expect(name).toHaveFocus())
  },
}
