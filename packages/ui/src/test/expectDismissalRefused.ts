import { expect, fireEvent, screen, userEvent, waitFor } from 'storybook/test'
import { requireElement } from './requireElement.ts'

/**
 * Clicks the open dialog's container, which is what a click outside the paper hits and what MUI turns into `backdropClick`.
 */
export const clickOutsideDialog = async (): Promise<void> => {
  const container = requireElement(
    screen.getByRole('dialog').parentElement,
    "the dialog's .MuiDialog-container",
  )
  await userEvent.click(container, { pointerEventsCheck: 0 })
}

/**
 * Attempts to dismiss the open dialog with Escape and with a click outside it, and asserts it is still open: the refusal counterpart of `dismissWithEscape`,
 * which waits for the dialog to leave. Escape is sent to the dialog itself, not the focused element, so it does not wait on where focus is: disabling the
 * focused Submit leaves it on the body until the dialog's focus repair returns it a microtask later.
 */
export const expectDismissalRefused = async (): Promise<void> => {
  fireEvent.keyDown(screen.getByRole('dialog'), { code: 'Escape', key: 'Escape' })
  await clickOutsideDialog()
  await waitFor(() => expect(screen.getByRole('dialog')).toBeVisible())
}
