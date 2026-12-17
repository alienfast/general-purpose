/**
 * Proves a validation rule by the field's own message. `fireEvent.blur` does not bubble to React, so `expectFieldMessage` visits the field with
 * `focusOut`. A date field's group does not hear that event: visit one of its sections first, then pass the group. When to use which:
 * `.claude/rules/storybook.md` § A form story proves a validation rule by the field's message, never by the Save button.
 */
import { expect, fireEvent, waitFor } from 'storybook/test'

const SHOWN_CHARACTERS = 20

// Names the field and what it holds in an assertion's failure, so a multi-arm play says which arm failed. Anything outside printable ASCII is escaped,
// or a zero-width value would read as an empty one.
const describeField = (field: HTMLElement) => {
  const name = field.getAttribute('name') || field.id
  if (field instanceof HTMLInputElement && field.type === 'checkbox') {
    return `${name} (checked: ${field.checked})`
  }
  const value =
    field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field.value : ''
  const characters = Array.from(value)
  const shown = characters
    .slice(0, SHOWN_CHARACTERS)
    .map((character) => {
      const codePoint = character.codePointAt(0) ?? 0
      return codePoint >= 0x20 && codePoint <= 0x7e ? character : `\\u{${codePoint.toString(16)}}`
    })
    .join('')
  const ellipsis = characters.length > SHOWN_CHARACTERS ? '…' : ''
  return `${name} (value: "${shown}${ellipsis}", ${characters.length} characters)`
}

export const expectFieldMessage = async (field: HTMLElement, message: RegExp) => {
  const label = describeField(field)
  fireEvent.focusOut(field)
  await waitFor(() => expect(field, label).toHaveAccessibleDescription(message))
  await expect(field, label).toHaveAttribute('aria-invalid', 'true')
}

/**
 * A value reads clean before the async validators have ruled on it, so give them a beat and look again. Call it only after a refused arm visited
 * the same field, or a missing message is just an untouched field.
 */
export const expectFieldAccepted = async (field: HTMLElement, message: RegExp) => {
  const label = describeField(field)
  await waitFor(() => expect(field, label).not.toHaveAccessibleDescription(message))
  await new Promise((resolve) => setTimeout(resolve, 250))
  await expect(field, label).not.toHaveAccessibleDescription(message)
  await expect(field, label).not.toHaveAttribute('aria-invalid', 'true')
}
