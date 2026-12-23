import resources from 'virtual:i18next-loader'
import { defaultI18NextOptions } from '@alienfast/common/i18n/defaultI18NextOptions'
import { i18nextLogger } from '@alienfast/common/i18n/i18nextLogger'
import { initializeDayjs } from '@alienfast/common/util/dates'
import { FormDebugSpyContext } from '@alienfast/form/FormDebugSpyContext'
import StorybookFormSpy from '@alienfast/form/StorybookFormSpy'
import { initializeBrowserLogger } from '@alienfast/logger-browser'
import type { Preview } from '@storybook/nextjs-vite'
import { use } from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { I18nextProvider, initReactI18next } from 'react-i18next'
import { MockedRoot } from './MockedRoot.tsx'
import { createStoryTheme } from './theme.ts'
import { viewports } from './viewports.ts'

initializeBrowserLogger()
initializeDayjs()

const i18n = use(i18nextLogger).use(LanguageDetector).use(initReactI18next)
void i18n.init({ ...defaultI18NextOptions, resources })

// Defined by vitest.config.ts only, hence the `typeof` guard for the interactive Storybook.
declare const __STORYBOOK_DISABLE_ANIMATIONS__: boolean | undefined
const disableAnimations =
  typeof __STORYBOOK_DISABLE_ANIMATIONS__ !== 'undefined' && __STORYBOOK_DISABLE_ANIMATIONS__

const theme = createStoryTheme({ disableAnimations })

const preview: Preview = {
  decorators: [
    (StoryFn) => (
      <I18nextProvider i18n={i18n}>
        <MockedRoot theme={theme}>
          <FormDebugSpyContext value={StorybookFormSpy}>
            <StoryFn />
          </FormDebugSpyContext>
        </MockedRoot>
      </I18nextProvider>
    ),
  ],
  parameters: {
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/ } },
    nextjs: { appDirectory: true },
    options: { storySort: { method: 'alphabetical' } },
    viewport: { options: viewports },
  },
}

export default preview
