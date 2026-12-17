import fs from 'node:fs'
import path from 'node:path'

import globAll from 'glob-all'
import type { Resource } from 'i18next'
import * as yaml from 'js-yaml'
import { merge } from 'lodash-es'

// const log = Logger.get('createI18nResources')

function enumerateLangs(dir: string) {
  return fs.readdirSync(dir).filter((file: string) => {
    return fs.statSync(path.join(dir, file)).isDirectory()
  })
}

// https://github.com/jpillora/node-glob-all#usage
function findAll(globs: string[], cwd: string) {
  const globArray = Array.isArray(globs) ? globs : [globs]

  return globAll.sync(globArray, { cwd, realpath: true }) ?? []
}

interface Options {
  basenameAsNamespace?: boolean
  include?: string[]
  overrides?: string[]
}

/**
 *
 * @param {string} appLocalesDir - absolute path to the index.js in the top level locales dir
 * @param {{[p: string]: any}} options
 * @returns {string}
 */
export function createI18nResources(appLocalesDir: string, opts: Options = {}): Resource {
  const options = Object.assign(
    { basenameAsNamespace: false, include: ['**/*.json', '**/*.yml', '**/*.yaml'], overrides: [] },
    opts,
  )

  if (!fs.existsSync(appLocalesDir)) {
    throw new Error(`Directory does not exist: ${appLocalesDir}`)
  }
  let appResBundle: Resource = {}
  // log.debug(`Bundling locales from ${appLocalesDir} (ordered least specific to most):`)

  // needs to be ordered in least specialized to most e.g. library locale -> app locale
  const moduleLocalesDirs = options.overrides.map((override: string) => {
    if (path.isAbsolute(override)) {
      return override
    } else {
      return path.join(appLocalesDir, override)
    }
  })

  moduleLocalesDirs.push(appLocalesDir)
  moduleLocalesDirs.forEach((localesDir) => {
    // all subdirectories match language codes
    const langs = enumerateLangs(localesDir)
    for (const lang of langs) {
      const resBundle: any = {}
      resBundle[lang] = {}

      const fullLangPath: string = path.join(localesDir, lang)
      const langFiles: string[] = findAll(options.include, fullLangPath)
      for (const fullPath of langFiles) {
        // log.debug('\t' + fullPath)

        const fileContent = fs.readFileSync(fullPath)
        const extname = path.extname(fullPath)
        const nameSpaceName = path.basename(fullPath, extname)
        let parsedContent: any
        if (extname === '.yaml' || extname === '.yml') {
          parsedContent = yaml.load(String(fileContent))
        } else {
          parsedContent = JSON.parse(String(fileContent))
        }
        if (options.basenameAsNamespace) {
          const ns = resBundle[lang] || {}
          ns[nameSpaceName] = parsedContent
          resBundle[lang] = ns
        } else {
          resBundle[lang] = parsedContent
        }
        appResBundle = merge(appResBundle, resBundle)
      }
    }
  })
  // log.debug('Final locales bundle (object): \n', log.dump(appResBundle))
  return appResBundle
}
