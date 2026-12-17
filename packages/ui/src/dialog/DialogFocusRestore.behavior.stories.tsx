/**
 * Pins where keyboard focus lands when a row action's dialog closes: on the opener while it is still enabled, wherever the page moved it, or nowhere when
 * the caller passed `disableRestoreFocus`. Consumers keep only wiring arms; the outcomes are pinned here, once.
 *
 * No spec sibling: this file asserts focus only.
 */
import Button from '@mui/material/Button'
import DialogActions from '@mui/material/DialogActions'
import DialogTitle from '@mui/material/DialogTitle'
import List from '@mui/material/List'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useEffect, useRef, useState } from 'react'
import { expect, screen, userEvent, waitFor } from 'storybook/test'
import { Container, Item } from '../Layout.tsx'
import { ItemActionButtons } from '../list/ItemActionButtons.tsx'
import { ListItem } from '../list/ListItem.tsx'
import { Chromatic } from '../test/Chromatic.ts'
import { requireElement } from '../test/requireElement.ts'
import { stopWhenDetached } from '../test/stopWhenDetached.ts'
import { Dialog } from './Dialog.tsx'

interface ConfirmableRowProps {
  /** Whether confirming disables the action that opened the dialog, in the same handler that closes it. */
  disablesOpener: boolean
  /** Whether the dialog opts out of focus restore. */
  disableRestoreFocus: boolean
  /** Whether the page itself moves focus to its own next control once the dialog closes. */
  focusesNextOnClose: boolean
}

const ConfirmableRow = ({
  disablesOpener,
  disableRestoreFocus,
  focusesNextOnClose,
}: ConfirmableRowProps) => {
  const [open, setOpen] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [focusNext, setFocusNext] = useState(false)
  const nextRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (focusNext) nextRef.current?.focus()
  }, [focusNext])
  return (
    <>
      <List>
        <ListItem>
          <Container sx={{ alignItems: 'center' }}>
            <Item>Row</Item>
            <ItemActionButtons
              buckets={[
                {
                  actions: [
                    {
                      disabled: confirmed,
                      onClick: () => setOpen(true),
                      tooltip: confirmed ? 'Already confirmed' : 'Confirm',
                      type: 'delete',
                    },
                  ],
                },
              ]}
              name="confirmable"
            />
          </Container>
        </ListItem>
      </List>
      <Button id="next" ref={nextRef}>
        Next
      </Button>
      <Dialog disableRestoreFocus={disableRestoreFocus} open={open} onClose={() => setOpen(false)}>
        <DialogTitle>Confirm</DialogTitle>
        <DialogActions>
          <Button
            onClick={() => {
              setConfirmed(disablesOpener)
              setFocusNext(focusesNextOnClose)
              setOpen(false)
            }}
          >
            Confirm it
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

const meta = {
  args: {
    disableRestoreFocus: false,
    disablesOpener: true,
    focusesNextOnClose: false,
  },
  component: ConfirmableRow,
  parameters: Chromatic.behavior,
  title: 'ui/dialog/DialogFocusRestore',
} satisfies Meta<typeof ConfirmableRow>

export default meta
type Story = StoryObj<typeof meta>

const opener = () =>
  requireElement(document.querySelector<HTMLElement>('#delete-confirmable'), 'the row action')

const confirmFromKeyboard = async (canvasElement: HTMLElement) => {
  const action = opener()
  action.focus()
  await userEvent.keyboard('{Enter}', stopWhenDetached(canvasElement))
  const confirm = await screen.findByRole('button', { name: 'Confirm it' })
  confirm.focus()
  await userEvent.keyboard('{Enter}', stopWhenDetached(canvasElement))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
}

export const ConfirmThatLeavesTheOpenerEnabledFocusesTheOpener: Story = {
  args: { disablesOpener: false },
  play: async ({ canvasElement }) => {
    await confirmFromKeyboard(canvasElement)
    await waitFor(() => expect(document.activeElement).toBe(opener()))
    expect(opener()).toBeEnabled()
  },
}

export const ConfirmThatMovesFocusElsewhereKeepsIt: Story = {
  args: { focusesNextOnClose: true },
  play: async ({ canvasElement }) => {
    await confirmFromKeyboard(canvasElement)
    await waitFor(() => expect(opener()).toBeDisabled())
    await waitFor(() =>
      expect(document.activeElement).toBe(
        requireElement(document.querySelector<HTMLElement>('#next'), 'the next control'),
      ),
    )
  },
}

export const ConfirmWithRestoreFocusDisabledLeavesFocusUnclaimed: Story = {
  args: { disableRestoreFocus: true },
  play: async ({ canvasElement }) => {
    await confirmFromKeyboard(canvasElement)
    await waitFor(() => expect(opener()).toBeDisabled())
    await waitFor(() => expect(document.activeElement).toBe(document.body))
  },
}

export const ConfirmWithRestoreFocusDisabledLeavesAnEnabledOpenerUnfocused: Story = {
  args: { disableRestoreFocus: true, disablesOpener: false },
  play: async ({ canvasElement }) => {
    await confirmFromKeyboard(canvasElement)
    await waitFor(() => expect(document.activeElement).toBe(document.body))
    expect(opener()).toBeEnabled()
  },
}
