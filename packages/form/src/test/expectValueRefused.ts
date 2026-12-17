import { fireEvent } from 'storybook/test'
import { expectFieldAccepted, expectFieldMessage } from './expectFieldMessage.ts'

/**
 * Proves a form field refuses a value by the message it shows: the valid value is accepted once the field has been visited, then the refused one shows the
 * message. A first value is needed because two blank entries can store the same form value, so the earlier message would pass for the later one.
 */
export const expectValueRefused = async (
  field: HTMLElement,
  { message, refused, valid }: { message: RegExp; refused: string; valid: string },
): Promise<void> => {
  fireEvent.change(field, { target: { value: valid } })
  fireEvent.focusOut(field)
  await expectFieldAccepted(field, message)
  fireEvent.change(field, { target: { value: refused } })
  await expectFieldMessage(field, message)
}
