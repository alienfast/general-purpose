/**
 * Story-play helper: fires a change on a date field's hidden input, the one MUI X renders aria-hidden beside the section spinbuttons. React's onChange
 * listens to `input`, and only a value set through the prototype setter registers as a change.
 */
export const changeHiddenInput = (canvasElement: HTMLElement, value: string): void => {
  const hidden = canvasElement.querySelector<HTMLInputElement>('input[aria-hidden="true"]')
  if (!hidden) throw new Error('the picker rendered no hidden input')

  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(hidden, value)
  hidden.dispatchEvent(new Event('input', { bubbles: true }))
}
