/**
 * Assertion tests for AutoComplete — no Chromatic snapshots; visual states live in AutoComplete.stories.tsx.
 */
import { Logger } from '@alienfast/logger'
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import { Caption } from '@alienfast/ui/typo'
import { object, string } from '@alienfast/validation/base'
import { Button, Stack } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import type { FormRenderProps } from 'react-final-form'
import { useTranslation } from 'react-i18next'
import { expect, fireEvent, screen, spyOn, userEvent, waitFor, within } from 'storybook/test'

import { Form } from '../Form.tsx'
import { type SetValue, setValue } from '../mutators.ts'
import { typeIntoCombobox } from '../test/typeIntoCombobox.ts'
import { Text } from '../text/Text.tsx'
import {
  autoCompleteMeta,
  ColorSuggestions,
  colorSchema,
  Definitions,
  FieldPopulateForm,
  FormValue,
  Words,
} from './AutoComplete.stories.shared.tsx'
import { AutoComplete, type Suggestion } from './index.ts'

const log = Logger.get('AutoComplete.behavior.stories')

const meta = {
  ...autoCompleteMeta,
  parameters: { ...autoCompleteMeta.parameters, ...Chromatic.behavior },
  title: 'form/AutoComplete/AutoComplete',
} satisfies Meta<typeof AutoComplete<Suggestion>>
export default meta
type Story = StoryObj<typeof AutoComplete>

export const TypeAndBackspace: Story = {
  // freeSolo: this story exercises committing unmatched typed text to the form value —
  // that path is gated on freeSolo, so it must be explicit here.
  args: { freeSolo: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const input = await typeIntoCombobox(canvas, 'Green')

    // Verify typed value shows in input
    await expect(input).toHaveValue('Green')

    // Hit backspace twice to get "Gre"
    await userEvent.keyboard('{Backspace}{Backspace}', stopWhenDetached(input))

    // Verify value after backspace
    await expect(input).toHaveValue('Gre')

    // Verify form value via spy
    const formValue = canvas.getByTestId('form-values')
    await expect(formValue).toHaveTextContent('Gre')
  },
  render: (args) => (
    <Form schema={colorSchema}>
      <Stack spacing={1}>
        <FormValue />
        <AutoComplete {...args} />
      </Stack>
    </Form>
  ),
}

export const TypeUnmatchedNonFreeSolo: Story = {
  // No freeSolo override — restores package-level coverage of the non-freeSolo "no exact match" branch that
  // TypeAndBackspace stopped covering once it flipped to freeSolo.
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = await canvas.findByRole('combobox')
    const formValue = canvas.getByTestId('form-values')

    await userEvent.click(input)
    await userEvent.type(input, 'Not A Real Color', { ...stopWhenDetached(input) })

    // Renders while typing (so filtering/searching stays usable) but never commits to the form value
    await expect(input).toHaveValue('Not A Real Color')
    await expect(formValue).not.toHaveTextContent('Not A Real Color')

    // Blurring away must clear the rejected text — it cannot stay pinned to the field after the user tabs away
    await userEvent.tab()
    await waitFor(() => expect(input).toHaveValue(''))
  },
  render: (args) => (
    <Form schema={colorSchema}>
      <Stack spacing={1}>
        <FormValue />
        <AutoComplete {...args} />
      </Stack>
    </Form>
  ),
}

function ExternalSetColorForm() {
  return (
    <Form schema={colorSchema} mutators={{ setValue }}>
      {({
        form: {
          mutators: { setValue },
        },
      }: FormRenderProps<unknown>) => (
        <Stack spacing={1}>
          <FormValue />
          <AutoComplete name="color" options={ColorSuggestions} />
          {/* A value with no matching suggestion: matchedSuggestion stays null before and after, so MUI's own
              value-prop resync (which independently fires a 'reset' input-change) never fires — isolating the
              select-all-delete fix below from the separate blur/reset fix, which would otherwise mask it. */}
          <Button onClick={() => setValue('color', 'Legacy Unregistered Co')}>
            Set Unregistered Externally
          </Button>
        </Stack>
      )}
    </Form>
  )
}

export const ClearedTypedTextReflectsExternalValue: Story = {
  // Select-all-delete must reset the in-progress typed text to null, not a stuck '' — otherwise the
  // display never recovers once the form value is set from outside typing (a setValue mutator, a model reinit).
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = await canvas.findByRole('combobox')

    await userEvent.click(input)
    await userEvent.type(input, 'Zzz', { ...stopWhenDetached(input) })
    await userEvent.clear(input)
    await expect(input).toHaveValue('')

    // fireEvent.click, not userEvent.click: userEvent's click sequence blurs the still-focused AutoComplete
    // input first, which would clear typedText via the sibling blur fix and mask the regression this story
    // targets — a plain fireEvent click leaves focus (and any stuck typedText) alone.
    const setButton = await canvas.findByRole('button', { name: 'Set Unregistered Externally' })
    fireEvent.click(setButton)
    await waitFor(() => expect(input).toHaveValue('Legacy Unregistered Co'))
  },
  render: () => <ExternalSetColorForm />,
}

export const SelectFromDropdown: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const input = await canvas.findByRole('combobox')
    await userEvent.click(input)

    // Type partial match
    await userEvent.type(input, 'Blu', { ...stopWhenDetached(input) })

    // Click the matching option (portal, so use screen)
    const option = await screen.findByRole('option', { name: 'Blue' })
    await userEvent.click(option)

    // Verify selection in form
    const formValue = canvas.getByTestId('form-values')
    await expect(formValue).toHaveTextContent('blue')
  },
  render: (args) => (
    <Form schema={colorSchema}>
      <Stack spacing={1}>
        <FormValue />
        <AutoComplete {...args} />
      </Stack>
    </Form>
  ),
}

export const FieldPopulateSelectCat: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Clear the existing value
    const clearButton = await canvas.findByTitle('Clear')
    await userEvent.click(clearButton)

    // Click input and type to filter
    const wordInput = await canvas.findByLabelText('Word')
    await userEvent.click(wordInput)
    await userEvent.type(wordInput, 'C', { ...stopWhenDetached(wordInput) })

    // Select Cat from dropdown
    const catOption = await screen.findByRole('option', { name: 'Cat' })
    await userEvent.click(catOption)

    // Verify definition was populated
    await waitFor(async () => {
      const definitionInput = canvas.getByLabelText('Definition')
      await expect(definitionInput).toHaveValue(Definitions.cat)
    })
  },
  render: () => <FieldPopulateForm />,
}

// Typing an option's exact label already writes its value to the form, so the later pick of that same option is the
// case MUI's own onChange stays silent on — these plays commit it after the exact label is already in the input.
const typeCatExactly = async (canvasElement: HTMLElement): Promise<HTMLElement> => {
  const canvas = within(canvasElement)
  await userEvent.click(await canvas.findByTitle('Clear'))
  const wordInput = await canvas.findByLabelText('Word')
  await userEvent.click(wordInput)
  await userEvent.type(wordInput, 'Cat', { ...stopWhenDetached(wordInput) })
  await expect(wordInput).toHaveValue('Cat')
  await screen.findByRole('option', { name: 'Cat' })
  // Typing is not a selection: the exact match reaches the form value but never the consumer's onChange.
  await expect(canvas.getByLabelText('Definition')).toHaveValue('')
  return wordInput
}

export const FieldPopulateTypedExactThenClick: Story = {
  play: async ({ canvasElement }) => {
    await typeCatExactly(canvasElement)
    await userEvent.click(screen.getByRole('option', { name: 'Cat' }), { pointerEventsCheck: 0 })
    await waitFor(() =>
      expect(within(canvasElement).getByLabelText('Definition')).toHaveValue(Definitions.cat),
    )
  },
  render: () => <FieldPopulateForm />,
}

export const FieldPopulateTypedExactThenEnter: Story = {
  play: async ({ canvasElement }) => {
    const wordInput = await typeCatExactly(canvasElement)
    await userEvent.keyboard('{Enter}', stopWhenDetached(wordInput))
    await waitFor(() =>
      expect(within(canvasElement).getByLabelText('Definition')).toHaveValue(Definitions.cat),
    )
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
  },
  render: () => <FieldPopulateForm />,
}

export const FieldPopulateFreeSoloTypedExactThenEnter: Story = {
  play: async ({ canvasElement }) => {
    const wordInput = await typeCatExactly(canvasElement)
    await userEvent.keyboard('{Enter}', stopWhenDetached(wordInput))
    await waitFor(() =>
      expect(within(canvasElement).getByLabelText('Definition')).toHaveValue(Definitions.cat),
    )
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
  },
  render: () => <FieldPopulateForm freeSolo />,
}

/**
 * A mouse highlight set BEFORE the exact label is typed must not survive into the Enter that follows — MUI itself
 * fires onHighlightChange('mouse') on hover, and the keystroke that types 'Cat' has to reset that latch or Enter
 * bails on a highlight the user no longer means.
 */
export const FreeSoloMouseHighlightResetByTypingStillCommitsOnEnter: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByTitle('Clear'))
    const wordInput = await canvas.findByLabelText('Word')
    await userEvent.click(wordInput)

    const dogOption = await screen.findByRole('option', { name: 'Dog' })
    await userEvent.hover(dogOption)
    await waitFor(() => expect(dogOption).toHaveClass('Mui-focused'))

    await userEvent.type(wordInput, 'Cat', { ...stopWhenDetached(wordInput) })
    await expect(wordInput).toHaveValue('Cat')
    await screen.findByRole('option', { name: 'Cat' })

    await userEvent.keyboard('{Enter}', stopWhenDetached(wordInput))
    await waitFor(() =>
      expect(within(canvasElement).getByLabelText('Definition')).toHaveValue(Definitions.cat),
    )
  },
  render: () => <FieldPopulateForm freeSolo />,
}

/** The `!open` guard: Enter with the listbox already closed (Escape) must not resurrect a typed-exact commit. */
export const FreeSoloEnterAfterEscapeClosesCommitsNothing: Story = {
  play: async ({ canvasElement }) => {
    const wordInput = await typeCatExactly(canvasElement)
    await userEvent.keyboard('{Escape}', stopWhenDetached(wordInput))
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())

    await userEvent.keyboard('{Enter}', stopWhenDetached(wordInput))
    // Sampled after a pause so a commit landing on a later render is caught rather than raced.
    await new Promise((resolve) => setTimeout(resolve, 300))
    await expect(within(canvasElement).getByLabelText('Definition')).toHaveValue('')
  },
  render: () => <FieldPopulateForm freeSolo />,
}

/**
 * Safari's IME-confirming Enter arrives with `keyCode 229` and `isComposing: false` — the ordinary `isComposing`
 * guard does not catch it, so the keyCode has to be checked on its own.
 */
export const FreeSoloImeConfirmingEnterCommitsNothing: Story = {
  play: async ({ canvasElement }) => {
    const wordInput = await typeCatExactly(canvasElement)
    fireEvent.keyDown(wordInput, { key: 'Enter', keyCode: 229 })
    // Sampled after a pause so a commit landing on a later render is caught rather than raced.
    await new Promise((resolve) => setTimeout(resolve, 300))
    await expect(within(canvasElement).getByLabelText('Definition')).toHaveValue('')
  },
  render: () => <FieldPopulateForm freeSolo />,
}

/** A Ctrl/Cmd-modified Enter is left to MUI, which commits nothing here — the same outcome as a modified click on the typed option. */
export const FreeSoloModifiedEnterCommitsNothing: Story = {
  play: async ({ canvasElement }) => {
    const wordInput = await typeCatExactly(canvasElement)
    await userEvent.keyboard('{Control>}{Enter}{/Control}', stopWhenDetached(wordInput))
    // Sampled after a pause so a commit landing on a later render is caught rather than raced.
    await new Promise((resolve) => setTimeout(resolve, 300))
    await expect(within(canvasElement).getByLabelText('Definition')).toHaveValue('')
  },
  render: () => <FieldPopulateForm freeSolo />,
}

function FieldPopulateExternalSetForm() {
  const handleChange = (selectedSuggestion: Suggestion | null, setValue: SetValue) => {
    const definition = selectedSuggestion?.value ? Definitions[selectedSuggestion.value] : null
    setValue('definition', definition)
  }

  const { t } = useTranslation('test')

  return (
    <Form
      t={t}
      schema={object().shape({ definition: string(), word: string() })}
      model={{ definition: '', word: '' }}
      mutators={{ setValue }}
    >
      {({
        form: {
          mutators: { setValue },
        },
      }: FormRenderProps<unknown>) => (
        <Stack spacing={1}>
          <AutoComplete
            name="word"
            options={Words}
            onChange={(_e, selectedSuggestion) =>
              handleChange(
                typeof selectedSuggestion === 'string' ? null : selectedSuggestion,
                setValue,
              )
            }
          />
          <Text name="definition" />
          <Button onClick={() => setValue('word', 'dog')}>Set Dog Externally</Button>
          <Button onClick={() => setValue('word', 'cat')}>Set Cat Externally</Button>
        </Stack>
      )}
    </Form>
  )
}

/**
 * The typed-origin marker names ONE commit, not a value: an external change away from the typed exact label and
 * then back to it must not let a later re-pick read as still-typed — the marker has to have been cleared in
 * between, or the pick would wrongly re-fire the consumer's onChange.
 */
export const ExternalValueChangeAwayAndBackDropsTypedOriginMarker: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const wordInput = await canvas.findByLabelText('Word')
    await userEvent.click(wordInput)
    await userEvent.type(wordInput, 'Cat', { ...stopWhenDetached(wordInput) })
    await screen.findByRole('option', { name: 'Cat' })
    await expect(canvas.getByLabelText('Definition')).toHaveValue('')

    await userEvent.click(await canvas.findByRole('button', { name: 'Set Dog Externally' }))
    await waitFor(() => expect(wordInput).toHaveValue('Dog'))
    await userEvent.click(await canvas.findByRole('button', { name: 'Set Cat Externally' }))
    await waitFor(() => expect(wordInput).toHaveValue('Cat'))

    await userEvent.click(wordInput)
    const catOption = await screen.findByRole('option', { name: 'Cat' })
    await userEvent.click(catOption, { pointerEventsCheck: 0 })

    // No new commit fires on the re-pick — sampled after a pause so a delayed commit is caught rather than raced.
    await new Promise((resolve) => setTimeout(resolve, 300))
    await expect(canvas.getByLabelText('Definition')).toHaveValue('')
  },
  render: () => <FieldPopulateExternalSetForm />,
}

function DisabledToggleColorForm() {
  const [disabled, setDisabled] = useState(false)
  return (
    <Form schema={colorSchema}>
      <Stack spacing={1}>
        {/* preventDefault on mousedown keeps the combobox focused, reproducing a caller flipping `disabled` on a
            still-focused field (e.g. `disabled={loading}` while options load) rather than a click that would blur it
            first. */}
        <Button onMouseDown={(e) => e.preventDefault()} onClick={() => setDisabled(true)}>
          Disable
        </Button>
        <AutoComplete name="color" options={ColorSuggestions} disabled={disabled} />
      </Stack>
    </Form>
  )
}

/**
 * Disabling a focused, open field must close the popup without React's "Cannot update a component while
 * rendering a different component" warning — MUI calls our onClose from inside its OWN render when a focused
 * field goes disabled, so the close has to already be reflected in the `open` prop we hand it, not reached by
 * calling back into our state from inside that render.
 */
export const DisablingWhileOpenClosesWithoutWarning: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const errorSpy = spyOn(console, 'error')
    try {
      const input = await canvas.findByRole('combobox')
      await userEvent.click(input)
      await waitFor(() => expect(screen.getByRole('listbox')).toBeVisible())

      await userEvent.click(await canvas.findByRole('button', { name: 'Disable' }))
      await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())

      for (const call of errorSpy.mock.calls) {
        expect(call.join(' ')).not.toMatch(/Cannot update a component/i)
      }
    } finally {
      errorSpy.mockRestore()
    }
  },
  render: () => <DisabledToggleColorForm />,
}

export const FieldPopulateTypedExactThenTabPopulatesNothing: Story = {
  play: async ({ canvasElement }) => {
    const wordInput = await typeCatExactly(canvasElement)
    await userEvent.tab()
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    // Still 'Cat' after blur: a non-freeSolo field clears uncommitted text on blur, so this is the committed value.
    await expect(wordInput).toHaveValue('Cat')
    await expect(within(canvasElement).getByLabelText('Definition')).toHaveValue('')
  },
  render: () => <FieldPopulateForm />,
}

// --- Duplicate-label regression story ---
// Two suggestions share the same label ('Bat') but differ in value ('bat-animal' vs 'bat-sport'). A component that re-matched by label would always pick the
// first match, so selecting 'bat-sport' populated the wrong definition. This story pins selecting the second option populating the correct companion field.
const BatSuggestions: Suggestion[] = [
  { label: 'Bat', value: 'bat-animal' },
  { label: 'Bat', value: 'bat-sport' },
]

const BatDefinitions: Record<string, string> = {
  'bat-animal': 'a nocturnal flying mammal of the order Chiroptera',
  'bat-sport': 'a club used to hit a ball',
}

function FieldPopulateDuplicateLabelsForm() {
  const handleChange = (selectedSuggestion: Suggestion | null, setValue: SetValue) => {
    log.debug('handleChange duplicate', selectedSuggestion)
    const definition = selectedSuggestion?.value ? BatDefinitions[selectedSuggestion.value] : null
    setValue('definition', definition)
  }

  const { t } = useTranslation('test')

  return (
    <Form
      t={t}
      schema={object().shape({ definition: string(), word: string() })}
      model={{ definition: '', word: '' }}
      mutators={{ setValue }}
    >
      {({
        form: {
          mutators: { setValue },
        },
      }: FormRenderProps<unknown>) => (
        <>
          <Caption>
            Two options share the label &apos;Bat&apos; — selecting the second must populate its
            definition
          </Caption>
          <AutoComplete
            name="word"
            options={BatSuggestions}
            onChange={(_e, selectedSuggestion) => handleChange(selectedSuggestion, setValue)}
          />
          <Text name="definition" />
        </>
      )}
    </Form>
  )
}

export const FieldPopulateDuplicateLabels: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Open the dropdown
    const wordInput = await canvas.findByLabelText('Word')
    await userEvent.click(wordInput)

    // Both options are named 'Bat' — click the SECOND one (bat-sport)
    const batOptions = await screen.findAllByRole('option', { name: 'Bat' })
    const secondBat = batOptions[1]
    if (!secondBat) throw new Error('Expected two Bat options in the dropdown')
    await userEvent.click(secondBat, { pointerEventsCheck: 0 })

    // Verify the companion field was populated with the SECOND bat's definition, not the first
    await waitFor(async () => {
      const definitionInput = canvas.getByLabelText('Definition')
      await expect(definitionInput).toHaveValue(BatDefinitions['bat-sport'])
    })
  },
  render: () => <FieldPopulateDuplicateLabelsForm />,
}

// --- Duplicate-VALUE regression story ---
// The mirror of the duplicate-LABEL case above: two suggestions share the same VALUE ('apple') but differ in
// label. A companion lookup keyed by value can't tell them apart, so each carries its own discriminator instead.
// Before the exact-match branch remembered the option (not just its value), recovering a typed exact label always
// fell back to the FIRST same-value option — this pins that typing and recovering the SECOND resolves to it.
interface DuplicateValueSuggestion extends Suggestion {
  note: string
}

const DuplicateValueSuggestions: DuplicateValueSuggestion[] = [
  { label: 'Green Apple', note: 'the first apple', value: 'apple' },
  { label: 'Red Apple', note: 'the second apple', value: 'apple' },
]

function FieldPopulateDuplicateValuesForm() {
  const handleChange = (
    selectedSuggestion: DuplicateValueSuggestion | null,
    setValue: SetValue,
  ) => {
    setValue('definition', selectedSuggestion?.note ?? null)
  }

  const { t } = useTranslation('test')

  return (
    <Form
      t={t}
      schema={object().shape({ definition: string(), word: string() })}
      model={{ definition: '', word: '' }}
      mutators={{ setValue }}
    >
      {({
        form: {
          mutators: { setValue },
        },
      }: FormRenderProps<unknown>) => (
        <>
          <Caption>
            Two options share the value &apos;apple&apos; — recovering the typed SECOND label must
            populate its own definition, not the first's
          </Caption>
          <AutoComplete
            name="word"
            options={DuplicateValueSuggestions}
            freeSolo
            onChange={(_e, selectedSuggestion) =>
              handleChange(
                typeof selectedSuggestion === 'string' ? null : selectedSuggestion,
                setValue,
              )
            }
          />
          <Text name="definition" />
        </>
      )}
    </Form>
  )
}

export const FieldPopulateDuplicateValuesTypedThenEnterPicksTypedLabel: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const wordInput = await canvas.findByLabelText('Word')
    await userEvent.click(wordInput)
    await userEvent.type(wordInput, 'Red Apple', { ...stopWhenDetached(wordInput) })
    await screen.findByRole('option', { name: 'Red Apple' })
    await expect(canvas.getByLabelText('Definition')).toHaveValue('')

    await userEvent.keyboard('{Enter}', stopWhenDetached(wordInput))
    await waitFor(() => expect(canvas.getByLabelText('Definition')).toHaveValue('the second apple'))
  },
  render: () => <FieldPopulateDuplicateValuesForm />,
}

// 'Cat' is a prefix of 'Catfish', so typing it exactly still lists both — room to arrow away from the typed match.
const FishSuggestions: Suggestion[] = [
  { label: 'Cat', value: 'cat' },
  { label: 'Catfish', value: 'catfish' },
]

const FishDefinitions: Record<string, string> = {
  cat: 'a small domesticated carnivore',
  catfish: 'a freshwater fish with whisker-like barbels',
}

function FreeSoloPrefixForm() {
  const { t } = useTranslation('test')

  return (
    <Form
      t={t}
      schema={object().shape({ definition: string(), word: string() })}
      model={{ definition: '', word: '' }}
      mutators={{ setValue }}
    >
      {({
        form: {
          mutators: { setValue },
        },
      }: FormRenderProps<unknown>) => (
        <>
          <AutoComplete
            name="word"
            options={FishSuggestions}
            freeSolo
            onChange={(_e, selected) =>
              setValue(
                'definition',
                selected !== null && typeof selected === 'object'
                  ? FishDefinitions[selected.value]
                  : null,
              )
            }
          />
          <Text name="definition" />
        </>
      )}
    </Form>
  )
}

/** Arrowing to another option after typing an exact label makes Enter pick the highlighted option, not the typed one. */
export const FreeSoloEnterPicksArrowedOptionOverTyped: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const wordInput = await canvas.findByLabelText('Word')
    await userEvent.click(wordInput)
    await userEvent.type(wordInput, 'Cat', { ...stopWhenDetached(wordInput) })
    await screen.findByRole('option', { name: 'Catfish' })
    await userEvent.keyboard('{ArrowDown}', stopWhenDetached(wordInput))
    await waitFor(() =>
      expect(screen.getByRole('option', { name: 'Catfish' })).toHaveClass('Mui-focused'),
    )
    await userEvent.keyboard('{Enter}', stopWhenDetached(wordInput))
    await waitFor(() =>
      expect(canvas.getByLabelText('Definition')).toHaveValue(FishDefinitions.catfish),
    )
    await expect(wordInput).toHaveValue('Catfish')
  },
  render: () => <FreeSoloPrefixForm />,
}
