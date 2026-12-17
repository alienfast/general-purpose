import { expect, fireEvent, screen, waitFor } from 'storybook/test'

/**
 * Dismisses the open dialog with Escape and waits for it to leave the DOM. The key is sent to the dialog itself, not the focused element, so it does not
 * wait on where focus is: submitting disables the focused Submit button, and the dialog's focus repair only returns focus to it a microtask later.
 */
export const dismissWithEscape = async (): Promise<void> => {
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}
