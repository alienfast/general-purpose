import { Logger } from '@alienfast/logger'
import type { InitOptions } from 'i18next'

const DEBUG = false
const log = Logger.get('i18n')

function missingKeyHandler(
  lngs: readonly string[],
  ns: string,
  key: string,
  _fallbackValue: string,
  _updateMissing: boolean,
  _options: any,
) {
  log.error(`translation missing '${key}' for ${String(lngs)} ${ns}`)
}

// http://i18next.com/docs/options/#init-options
export const defaultI18NextOptions: InitOptions = {
  appendNamespaceToMissingKey: true,
  debug: DEBUG,
  defaultNS: 'common',
  fallbackLng: 'en',
  fallbackNS: ['common', 'yup'], // fallback, can be a string or an array of namespaces
  interpolation: {
    escapeValue: false, // not needed for react!!,
    nestingPrefix: '$t(',
    nestingSuffix: ')',
  },
  joinArrays: false,
  missingKeyHandler,
  ns: ['common', 'yup'], // files to load
  nsSeparator: ':',
  pluralSeparator: '_',
  preload: ['en'],
  react: {
    // https://react.i18next.com/components/i18next-instance.html
    nsMode: 'fallback',
  },
  returnEmptyString: false,
  returnNull: true, // a key may be empty on purpose
  returnObjects: true,
  saveMissing: true, // so we get the missing key handler triggers
  supportedLngs: ['en', 'es'],
}
