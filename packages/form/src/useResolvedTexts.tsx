import type { T } from '@alienfast/common/i18n/T'
import type { i18n as I18n } from 'i18next'

import { type ReactNode, useContext } from 'react'
import { I18nContext } from 'react-i18next'

import { FormContext } from './FormContext.ts'
import type { Labels } from './types.ts'

/**
 * A field's text is derived from its `name` against the `<Form t={t}>` namespace — there is no way to pass a key,
 * so the locale file is always keyed by field name and the two can't drift.
 *
 *   label        ->  `<name>.label`, else the flat `<name>`
 *   hint         ->  `<name>.hint`
 *   placeholder  ->  `<name>.placeholder`
 *
 * Only `label` falls back to the flat `<name>` — that bare key IS the label, so it can't also be the hint. Nest a
 * key only to give it a hint or placeholder; a label-only key stays flat. Lookup runs through `fallbackNS`, so a
 * field named after a `common` key (`firstName`, `email`) inherits that label for free.
 *
 * A field that must render NO label passes an explicit `label=""` — hence the `undefined` check at the call site
 * rather than a falsy one. `label=""` is real runtime code (it floats no MUI label), but the lint still flags it, so
 * it should carry a justified lint suppression like any other deviation from name-derivation.
 *
 * `exists` resolves the key without going through `translate`, so probing a field that has no such key does not
 * trip `saveMissing` / `missingKeyHandler` — which logs an error on every miss.
 *
 * The probe MUST run against the live instance from `I18nContext`, never the `i18next` module default. A host that
 * builds its i18n with `createInstance()` never initializes the module default, so probing the default would return
 * `undefined` for every key and silently derive NO text at all. A Storybook that `init()`s the module default hides
 * that failure.
 */
function autoText(
  i18n: I18n | undefined,
  t: T,
  name: string | undefined,
  kind: 'hint' | 'label' | 'placeholder',
): string | undefined {
  if (!i18n || !t || !name) return undefined

  // `rows[0].amount` and `rows.0.amount` both resolve against `rows.amount`.
  const base = name.replace(/\[\d+\]/g, '').replace(/\.\d+(?=\.|$)/g, '')
  const { ns } = t as T & { ns?: readonly string[] | string }
  const options = ns ? { ns } : undefined

  // Only `label` falls back to the flat `<name>`: that bare key IS the label, so it can't also be a hint/placeholder.
  const candidates = kind === 'label' ? [`${base}.label`, base] : [`${base}.${kind}`]
  for (const key of candidates) {
    if (!i18n.exists(key, options)) continue
    const value = t(key)
    // A nested key resolves to the { label, hint } object rather than a string — only the flat form yields text.
    if (typeof value === 'string') return value
  }
  return undefined
}

// Props the HOC adds to the wrapped component
export interface UseResolvedTextsConfig {
  /**
   * Collapse the reserved helper-text line when the field has no error or hint, instead of holding a blank line.
   * Only for fields that structurally can't error and carry no hint (fixed-option selects, unconstrained `.nullable()`
   * fields); on a field that *can* error this reintroduces the layout bounce the reserved line exists to prevent.
   */
  collapseHelperText?: boolean
  hint?: string
  label?: ReactNode
  placeholder?: string
}

export interface UseResolvedTextsResult extends UseResolvedTextsConfig {}

/**
 * Resolve a field's `label` / `hint` / `placeholder` against the `<Form t={t} />` namespace.
 *
 * Text is derived from the field's `name` (see {@link autoText}), so a text prop here is one of the few genuinely-dynamic
 * cases (a ReactNode label, a computed string). Those are passed through as-is.
 */
export function useResolvedTexts<P extends UseResolvedTextsConfig & { name?: string }>(
  props: P,
  labelsOverride?: Labels,
) {
  const { hint: hintProp, label: labelProp, name, placeholder: placeholderProp } = props
  const { labels, t } = useContext(FormContext)
  const { i18n } = useContext(I18nContext) ?? {}

  // An explicit prop wins; `name` is the fallback. Keyed on `undefined` rather than falsiness so a field that must
  // render no label can opt out with `label=""`.
  const label = labelProp === undefined ? autoText(i18n, t, name, 'label') : labelProp
  const hint = hintProp === undefined ? autoText(i18n, t, name, 'hint') : hintProp
  const placeholder =
    placeholderProp === undefined ? autoText(i18n, t, name, 'placeholder') : placeholderProp

  const resolvedTexts: UseResolvedTextsConfig = {}

  if (hint) {
    resolvedTexts.hint = hint
  }
  if (label) {
    resolvedTexts.label = label
  }
  if (placeholder) {
    resolvedTexts.placeholder = placeholder
  }

  /**
   * Convert label to placeholder on a field if `<form1 labels='placeholder' />`
   *
   *  Note: in the case that both `label` and `placeholder` is provided, `label` will always win because it is more
   *  important.  `placeholder` is only intended to be used in conjunction with `label` in this case.
   */
  const appliedLabelsOption: UseResolvedTextsConfig = { hint }
  const labelsOption = labelsOverride || labels

  // either <Form labels='placeholder' /> or <Form><Text labels='placeholder' /></Form> was set.
  if (labelsOption === 'placeholder') {
    appliedLabelsOption.placeholder = String(label || placeholder)
  } else {
    appliedLabelsOption.label = label
    appliedLabelsOption.placeholder = placeholder
  }

  return appliedLabelsOption
}
