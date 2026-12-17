/**
 * Scaffolding shared by AutoComplete's spec and behavior story files: the colour fixtures and schema, the form-value
 * spy readout, the word/definition field-populate form both populations render, and the title-less meta base each file
 * spreads under its own literal `title`. The name deliberately misses main.ts's story globs, so nothing here indexes as
 * a story — see .claude/rules/storybook.md § Story taxonomy.
 */
import { Logger } from '@alienfast/logger'
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { Caption } from '@alienfast/ui/typo'
import { object, string } from '@alienfast/validation/base'
import type { Meta } from '@storybook/nextjs-vite'
import type { FormRenderProps } from 'react-final-form'
import { useTranslation } from 'react-i18next'

import { Form } from '../Form.tsx'
import { type SetValue, setValue } from '../mutators.ts'
import { Spy } from '../Spy.tsx'
import { Text } from '../text/Text.tsx'
import { AutoComplete, type Suggestion } from './index.ts'

const log = Logger.get('AutoComplete.stories')

/** Displays the current form value for the color field */
export function FormValue() {
  return (
    <Spy name="color">
      {({ value }) => <Caption data-testid="form-values">Form value: {value as string}</Caption>}
    </Spy>
  )
}

export const ColorSuggestions: Suggestion[] = [
  { label: 'Red', value: 'red' },
  { label: 'Orange', value: 'orange' },
  { label: 'Yellow', value: 'yellow' },
  { label: 'Green', value: 'green' },
  { label: 'Blue', value: 'blue' },
  { label: 'Purple', value: 'purple' },
]

export const colorSchema = object().shape({
  color: string(),
})

export const autoCompleteMeta = {
  args: {
    label: 'Color',
    name: 'color',
    options: ColorSuggestions,
  },
  component: AutoComplete,
  parameters: Chromatic.xs,
} satisfies Meta<typeof AutoComplete<Suggestion>>

// --- Field Populate Example ---
export const Words: Suggestion[] = [
  { label: 'Cat', value: 'cat' },
  { label: 'Dog', value: 'dog' },
  { label: 'Mouse', value: 'mouse' },
]

export const Definitions: Record<string, string> = {
  cat: 'a small domesticated carnivore, Felis domestica or F. catus, bred in a number of varieties.',
  dog: 'a domesticated canid, Canis familiaris, bred in many varieties.',
  mouse:
    'any of numerous small Old World rodents of the family Muridae, especially of the genus Mus, introduced widely in other parts of the world.',
}

interface FieldPopulateFormProps {
  freeSolo?: boolean
}

export function FieldPopulateForm({ freeSolo = false }: FieldPopulateFormProps) {
  const handleChange = (selectedSuggestion: Suggestion | null, setValue: SetValue) => {
    log.debug('handleChange', selectedSuggestion)
    const definition = selectedSuggestion?.value ? Definitions[selectedSuggestion.value] : null
    setValue('definition', definition)
  }

  const { t } = useTranslation('test')

  return (
    <Form
      t={t}
      schema={object().shape({ definition: string(), word: string() })}
      model={{ definition: '', word: 'dog' }}
      mutators={{ setValue }}
    >
      {({
        form: {
          mutators: { setValue },
        },
      }: FormRenderProps<unknown>) => (
        <>
          <Caption>Upon selecting a word, the definition should populate</Caption>
          {/* biome-ignore lint/plugin: the label derives from `name`, but the hint belongs to this story alone; another story fields the same name with no hint. */}
          <AutoComplete
            name="word"
            options={Words}
            hint="Choose Cat"
            freeSolo={freeSolo}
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
