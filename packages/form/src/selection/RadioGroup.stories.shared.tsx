/**
 * Scaffolding shared by RadioGroup's spec and behavior story files: the colour radio children both populations render,
 * and the title-less meta base each file spreads under its own literal `title`. The name deliberately misses main.ts's
 * story globs, so nothing here indexes as a story — see .claude/rules/storybook.md § Story taxonomy.
 */

import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { FormControlLabel, Radio } from '@mui/material'
import type { Decorator, Meta } from '@storybook/nextjs-vite'
import { ColorSuggestions } from '../auto-complete/__tests__/color.ts'
import { RadioGroup } from './RadioGroup.tsx'

const withFragmentWrapper: Decorator = (s) => <div>{s()}</div> // hack for fragment

export const radioGroupMeta = {
  args: { label: 'Choose a color', name: 'radioColor' },
  component: RadioGroup,
  decorators: [withFragmentWrapper],
  parameters: Chromatic.xs,
} satisfies Meta<typeof RadioGroup>

export const colorRadios = ColorSuggestions.map((suggestion, index) => (
  <FormControlLabel
    control={<Radio />}
    key={suggestion.value}
    value={suggestion.value}
    label={suggestion.label}
    disabled={index > 1}
  />
))
