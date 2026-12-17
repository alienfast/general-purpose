import { MenuItem } from '@alienfast/ui/menu'
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { array, boolean, date, number, object, string } from '@alienfast/validation/base'
import { FormControlLabel, Radio } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useTranslation } from 'react-i18next'

import { AutoComplete, type Suggestion } from './auto-complete/index.ts'
import { DatePicker } from './date/index.ts'
import { Form, type FormProps } from './Form.tsx'
import { Money } from './number/Money.tsx'
import { Num } from './number/Num.tsx'
import { Phone } from './phone/Phone.tsx'
import { Checkbox } from './selection/Checkbox.tsx'
import { RadioGroup } from './selection/RadioGroup.tsx'
import { Select } from './selection/Select.tsx'
import { SelectionGroup } from './selection/SelectionGroup.tsx'
import { Switch } from './selection/Switch.tsx'
import { Password } from './text/Password.tsx'
import { Text } from './text/Text.tsx'

const COLORS = ['Red', 'Orange', 'Green']
const COLORS_AUTOCOMPLETE: Suggestion[] = []
const c = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Black', 'White']
c.map((color) => COLORS_AUTOCOMPLETE.push({ label: color, value: color }))

const schema = object().shape({
  amount: number(),
  bar: string(),
  baz: number(),
  checkboxes: array().of(object().shape({ checkboxValue: string() })),
  colorAutoComplete: string().matches(
    /(Red|Orange|Yellow|Green|Blue|Purple|Black|White)/,
    'string.matches',
  ),
  colorRadio: string().oneOf(['red', 'orange', 'green']),
  colorSelect: string().oneOf(['red', 'orange', 'green']),
  count: number(),
  date: date(),
  email: string().email().required(),
  end_date: date(),
  foo: string(),
  green: boolean(),
  mobilePhone: string(),
  multiselect: array().of(number()),
  orange: boolean(),
  password: string(),
  radioColor: string().oneOf(['red', 'orange', 'green']),
  red: boolean(),
  select: string(),
  switchgreen: boolean(),
  switchorange: boolean(),
  switchred: boolean(),
  textarea: string(),
  typeahead: string(),
  workPhone: string().phone(),
})

const AllFields = () => (
  <>
    <Text name="foo" />
    <Text name="bar" />
    <Text name="email" autoComplete="current-username" autoFocus />
    <Password name="password" autoComplete="current-password" />
    <Num name="count" />
    <Money name="amount" />
    <Phone name="workPhone" ext />
    <DatePicker name="end_date" />
    {/* freeSolo: the regex-`matches` demo below needs the typed string to actually commit (committing an unmatched
        string requires freeSolo) — otherwise `matches` never sees a value to reject. */}
    <AutoComplete name="colorAutoComplete" options={COLORS_AUTOCOMPLETE} freeSolo />
    <Select name="colorSelect" label="Pick a color (Select)" hint="Hint">
      {COLORS.map((color) => (
        <MenuItem key={color} value={color.toLowerCase()}>
          {color}
        </MenuItem>
      ))}
    </Select>
    <RadioGroup name="colorRadio" label="Choose a color" hint="Hint" row defaultValue="green">
      {COLORS.map((color, index) => (
        <FormControlLabel
          control={<Radio />}
          disabled={index > 1}
          key={color}
          label={color}
          value={color.toLowerCase()}
        />
      ))}
    </RadioGroup>
    <SelectionGroup label="Choose any colors" name="checkbox-selection-group" hint="Hint" row>
      {COLORS.map((color, index) => (
        <Checkbox key={color} label={color} name={color.toLowerCase()} disabled={index > 1} />
      ))}
    </SelectionGroup>
    <SelectionGroup label="Choose any colors" name="switch-selection-group" hint="Hint" row>
      {COLORS.map((color, index) => (
        <Switch
          key={color}
          label={color}
          name={`switch${color.toLowerCase()}`}
          disabled={index > 1}
        />
      ))}
    </SelectionGroup>
  </>
)

// The fields derive their text from `name` against the Form's namespace, so the demo needs a real one — `test`
// carries the fixtures, keyed by field name exactly as a feature namespace would be.
const FormTemplate = (props: FormProps) => {
  const { t } = useTranslation('test')
  return (
    <Form t={t} {...props}>
      <AllFields />
    </Form>
  )
}

const meta: Meta<typeof FormTemplate> = {
  args: { model: { radioColor: null }, schema },
  component: FormTemplate,
  parameters: Chromatic.xs,
  title: 'form/Form',
}
export default meta
type Story = StoryObj<typeof Form>

export const DefaultFloatingNone: Story = { name: 'default (floating, none)' }

export const LabelPlaceholders: Story = {
  args: { labels: 'placeholder' },
  name: 'label placeholders',
}

export const MarginDense: Story = { args: { margin: 'dense' }, name: 'margin dense' }

export const MarginNormal: Story = { args: { margin: 'normal' }, name: 'margin normal' }
