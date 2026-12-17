/**
 * The home of `useServerSearchInput`'s own behavior, driven through a real `AutoComplete` so the reasons MUI reports are the ones a picker sees: the debounced
 * trimmed term and the rule for when the typed text resets. A picker built on the hook needs only the arms that reach its own lines and never re-runs this
 * matrix. The harness renders an unstyled readout with no visual state of its own to capture, so it has no spec sibling.
 *
 * Unproven here: the `value === ''` guard on a `'blur'`. Without `autoSelect`, a blur through `AutoComplete` only ever reports an empty value, so removing the
 * guard leaves this file green.
 */

import { Button } from '@alienfast/ui/button/Button'
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { DEBOUNCED_SEARCH_WAIT } from '@alienfast/ui/test/debouncedSearchWait'
import { Caption } from '@alienfast/ui/typo'
import { Stack } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fireEvent, screen, userEvent, waitFor, within } from 'storybook/test'

import { Form } from '../Form.tsx'
import { ColorSuggestions } from './AutoComplete.stories.shared.tsx'
import { AutoComplete } from './AutoComplete.tsx'
import { useServerSearchInput } from './useServerSearchInput.ts'

const SearchInputHarness = () => {
  const { onInputChange, reset, seed, term, trimmedTyped, typed } = useServerSearchInput()
  return (
    <Stack>
      <AutoComplete name="color" onInputChange={onInputChange} options={ColorSuggestions} />
      <Caption data-testid="typed">{typed}</Caption>
      <Caption data-testid="term">{term}</Caption>
      <Caption data-testid="trimmed">{trimmedTyped}</Caption>
      <Button onClick={reset}>Reset search</Button>
      <Button onClick={() => seed('  Seeded ')}>Seed search</Button>
    </Stack>
  )
}

const meta = {
  component: SearchInputHarness,
  parameters: Chromatic.behavior,
  render: () => (
    <Form>
      <SearchInputHarness />
    </Form>
  ),
  title: 'form/AutoComplete/useServerSearchInput',
} satisfies Meta<typeof SearchInputHarness>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Long enough for a debounce of zero to have fired, and well inside the real 300ms one. The play reads the term synchronously after it, and timers run in due
 * order, so a stall on the runner cannot let the debounce overtake this wait.
 */
const pauseShorterThanTheDebounce = () => new Promise((resolve) => setTimeout(resolve, 50))

/**
 * One mounted field, walked through every way the text can end: the term follows what is typed, trimmed, once the debounce settles; choosing an option keeps
 * it, and so does editing it afterwards; the clear button, a blur with nothing selected and the hook's own `reset` each drop it. The input is driven with
 * `fireEvent.change`, one change reaching the same `'input'` path a keystroke does. Real interaction stays where the reason needs it: the click on an option,
 * the clear button and Tab (a real focus change is what makes MUI report `'blur'`).
 */
export const TermFollowsTypingAndResetsWhenTheFieldEmpties: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)
    const input = await canvas.findByRole('combobox')
    const typed = () => canvas.getByTestId('typed')
    const term = () => canvas.getByTestId('term')
    const focusInput = () => userEvent.click(input, { pointerEventsCheck: 0 })

    await step(
      'typing sets the raw text at once and the trimmed term only after the debounce',
      async () => {
        await focusInput()
        fireEvent.change(input, { target: { value: '  Re ' } })
        await pauseShorterThanTheDebounce()
        const termBeforeTheDebounce = term().textContent
        expect(typed().textContent).toBe('  Re ')
        expect(termBeforeTheDebounce).toBe('')
        await waitFor(() => expect(term().textContent).toBe('Re'), DEBOUNCED_SEARCH_WAIT)
      },
    )

    // MUI reports the chosen option's label with reason 'selectOption', which is not one the hook empties on, so it keeps the text the user typed.
    await step('choosing an option keeps the typed text and the term', async () => {
      fireEvent.change(input, { target: { value: 'Re' } })
      await userEvent.click(await screen.findByRole('option', { name: 'Red' }))
      await waitFor(() => expect(input).toHaveValue('Red'))
      expect(typed().textContent).toBe('Re')
      await pauseShorterThanTheDebounce()
      await waitFor(() => expect(term().textContent).toBe('Re'), DEBOUNCED_SEARCH_WAIT)
    })

    // MUI renders the clear button only for a committed value, so it exists here and not after the typing-only step above.
    await step('the clear button resets the typed text and the term', async () => {
      await userEvent.click(await canvas.findByTitle('Clear'))
      await waitFor(() => expect(typed().textContent).toBe(''))
      await waitFor(() => expect(term().textContent).toBe(''), DEBOUNCED_SEARCH_WAIT)
    })

    await step('a blur with no selection resets them', async () => {
      await focusInput()
      fireEvent.change(input, { target: { value: 'zz' } })
      await waitFor(() => expect(term().textContent).toBe('zz'), DEBOUNCED_SEARCH_WAIT)
      await userEvent.tab()
      await waitFor(() => expect(typed().textContent).toBe(''))
      await waitFor(() => expect(term().textContent).toBe(''), DEBOUNCED_SEARCH_WAIT)
    })

    await step('the hook reset empties the typed text and the term together', async () => {
      await focusInput()
      fireEvent.change(input, { target: { value: 'zz' } })
      await waitFor(() => expect(term().textContent).toBe('zz'), DEBOUNCED_SEARCH_WAIT)
      // fireEvent.click leaves focus in the field. A click that moved it would blur the input, and the blur would empty the typed text without the reset.
      fireEvent.click(canvas.getByRole('button', { name: 'Reset search' }))
      expect(typed().textContent).toBe('')
      // Read straight away: the debounce would empty the term on its own 300ms later, so only a reset that clears it itself passes this.
      expect(term().textContent).toBe('')
    })

    // A term padded with control or format characters must read as bare to a minimum-length floor measured against it.
    await step('control and format characters trim off both edges', async () => {
      await focusInput()
      const zeroWidthSpace = String.fromCodePoint(0x200b)
      const softHyphen = String.fromCodePoint(0x00ad)
      const nul = String.fromCodePoint(0)
      fireEvent.change(input, { target: { value: `${nul} ${softHyphen}ab${zeroWidthSpace}` } })
      await waitFor(() => expect(term().textContent).toBe('ab'), DEBOUNCED_SEARCH_WAIT)
      expect(canvas.getByTestId('trimmed').textContent).toBe('ab')
    })

    // Typing past a committed option drops the form value, and MUI follows the 'input' carrying the edit with a 'reset' to ''.
    await step('editing a committed option keeps the typed text and drives the term', async () => {
      fireEvent.change(input, { target: { value: 'Re' } })
      await userEvent.click(await screen.findByRole('option', { name: 'Red' }))
      await waitFor(() => expect(input).toHaveValue('Red'))
      fireEvent.change(input, { target: { value: 'Redx' } })
      await waitFor(() => expect(term().textContent).toBe('Redx'), DEBOUNCED_SEARCH_WAIT)
      expect(typed().textContent).toBe('Redx')
      expect(input).toHaveValue('Redx')
    })
  },
}

/** A host that learns its starting text after mount seeds it, and the term follows at once: the debounce is for keystrokes, not for text already held. */
export const SeedSetsTheTypedTextAndTheTermTogether: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('combobox')

    fireEvent.click(canvas.getByRole('button', { name: 'Seed search' }))
    expect(canvas.getByTestId('typed').textContent).toBe('  Seeded ')
    // Read straight away: the debounce would set the term on its own 300ms later, so only a seed that sets it itself passes this.
    expect(canvas.getByTestId('term').textContent).toBe('Seeded')
    expect(canvas.getByTestId('trimmed').textContent).toBe('Seeded')
  },
}
