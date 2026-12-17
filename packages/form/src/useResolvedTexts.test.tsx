// @vitest-environment jsdom
/**
 * Guards the one failure mode Chromatic structurally cannot see.
 *
 * Fields derive their label/hint/placeholder by probing i18next for `<name>.label` etc. A host that builds its i18n
 * with `createInstance()` never initializes the `i18next` module default — so a probe against that module default
 * resolves NOTHING and every derived label silently disappears. A Storybook that `init()`s the module default renders
 * the labels perfectly, so visual snapshots would report an empty diff while the host lost every label.
 *
 * The setup below is deliberately the host's: a `createInstance()` instance handed to `I18nextProvider`, with the
 * module default left untouched.
 */
import { defaultI18NextOptions } from '@alienfast/common/i18n/defaultI18NextOptions'
import { render, screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider, initReactI18next, useTranslation } from 'react-i18next'
import { describe, expect, it } from 'vitest'

import { Form } from './Form.tsx'
import { Text } from './text/Text.tsx'

const resources = {
  en: {
    common: { firstName: 'First name' },
    WidgetDialog: {
      amount: 'Total Amount',
      title: { hint: 'A clear, identifiable title', label: 'Widget Title' },
    },
  },
}

const Subject = () => {
  const { t } = useTranslation('WidgetDialog')
  return (
    <Form t={t}>
      <Text name="title" />
      <Text name="amount" />
      <Text name="firstName" />
      <Text name="unkeyed" />
    </Form>
  )
}

describe('useResolvedTexts', () => {
  it('derives text from the live createInstance() i18n, not the i18next module default', async () => {
    // The host's own options, not a hand-rolled subset — fallbackNS/nsSeparator/returnObjects all steer resolution.
    const i18n = createInstance()
    await i18n.use(initReactI18next).init({
      ...defaultI18NextOptions,
      lng: 'en',
      ns: ['common', 'WidgetDialog'],
      resources,
      saveMissing: false, // the real handler logs an error per miss; `unkeyed` below is a deliberate miss
    })

    render(
      <I18nextProvider i18n={i18n}>
        <Subject />
      </I18nextProvider>,
    )

    // Nested key -> label + hint.
    expect(screen.getByLabelText('Widget Title')).toBeDefined()
    expect(screen.getByText('A clear, identifiable title')).toBeDefined()

    // Flat key -> label only.
    expect(screen.getByLabelText('Total Amount')).toBeDefined()

    // Resolved through fallbackNS, with no key in the field's own namespace.
    expect(screen.getByLabelText('First name')).toBeDefined()

    // No key anywhere -> no label, and no missing-key error (the probe uses `exists`, not `translate`).
    expect(screen.queryByLabelText('unkeyed')).toBeNull()
  })
})
