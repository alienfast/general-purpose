/**
 * Scaffolding shared by Phone's spec and behavior story files: the validation schema every story's decorator wraps the
 * form in, and the title-less meta base each file spreads under its own literal `title`. The name deliberately misses
 * main.ts's story globs, so nothing here indexes as a story — see .claude/rules/storybook.md § Story taxonomy.
 */
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { object, string } from '@alienfast/validation/base'
import type { Meta } from '@storybook/nextjs-vite'

import { Phone } from './Phone.tsx'

export const schema = object().shape({
  phone: string().nullable().phone(),
  phoneRequired: string().required().phone(),
})

export const phoneMeta = {
  args: { autoFocus: true, hint: 'Some hint', label: 'Phone', name: 'phone' },
  component: Phone,
  parameters: Chromatic.xs,
} satisfies Meta<typeof Phone>
