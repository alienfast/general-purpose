#!/usr/bin/env node

import { Logger } from '@alienfast/logger'
import { initializeNodeLogger } from '@alienfast/logger-node'
import yargs from 'yargs'
import { hideBin } from 'yargs/helpers'

import { Gcr } from '../gcr/Gcr.ts'
import { resolveAppVersion } from '../resolveAppVersion.ts'

initializeNodeLogger()

const argv = yargs(hideBin(process.argv))
  .usage(
    '$0 [packages]\n\nTag all the packages in the monorepo with a new tag based on the current version',
  )
  .options({
    baseTag: { describe: 'Base tag to use for re-tagging', required: true, type: 'string' },

    dry: { default: false, describe: 'Do not actually tag anything', type: 'boolean' },
    packages: { array: true, describe: 'Packages to be tagged', required: true, type: 'string' },
    repository: {
      demandOption: true,
      describe: 'Registry holding the packages, e.g. gcr.io/my-project',
      type: 'string',
    },
    semver: {
      describe:
        'Version used to construct new tag - if not given will be resolved from package.json',
      type: 'string',
    },
    verbose: { alias: 'v', default: false, describe: 'More logging', type: 'boolean' },
  })
  .help()
  .parseSync()

const debug = argv.verbose
const gcr = new Gcr({ debug, repository: argv.repository })
const log = Logger.get('gcrAddTag', debug)

const packageUris: string[] = argv.packages.map((pkg: string) => `${gcr.repo()}/${pkg}`)
const newTag = `release-${argv.semver || (await resolveAppVersion({ debug }))}`

log.debug('argv', argv)

packageUris.forEach((packageUri) => {
  if (argv.dry) {
    log.info(`(dry run) addTag ${packageUri} ${argv.baseTag} with ${newTag}`)
  } else {
    log.info(`addTag ${packageUri} ${argv.baseTag} with ${newTag}`)
    gcr.addTag(packageUri, argv.baseTag, newTag)
  }
})
