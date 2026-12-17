#!/usr/bin/env node
import { Logger } from '@alienfast/logger'
import { initializeNodeLogger } from '@alienfast/logger-node'
import yargs from 'yargs'
import { hideBin } from 'yargs/helpers'

import { Git } from '../Git.ts'
import { categorizeCleanup } from '../gcr/categorizeCleanup.ts'
import { Gcr } from '../gcr/Gcr.ts'
import type { PackageVersion } from '../gcr/PackageVersion.ts'
import { resolveLastTagCommitDates } from '../gcr/resolveLastTagCommitDates.ts'

initializeNodeLogger()

const argv = yargs(hideBin(process.argv))
  .usage('$0 [packages]\n\nPrune all but the most recent images in the given registry repository')
  .options({
    //
    debugCwd: { describe: 'DEBUG ONLY', type: 'string' },
    dry: { default: false, describe: 'Do not actually delete anything', type: 'boolean' },

    minBuilds: { default: 3, describe: 'Minimum number of builds to retain', type: 'number' },
    minCanaryReleases: {
      default: 10,
      describe: 'Minimum number of canary releases to retain',
      type: 'number',
    },

    minDays: { default: 5, describe: 'Minimum number of days to retain any image', type: 'number' },
    minReleases: { default: 10, describe: 'Minimum number of releases retain', type: 'number' },
    packages: {
      array: true,
      describe: 'Restrict to be pruned e.g. api.  Defaults to all packages in the project repo',
      type: 'string',
    },
    repository: {
      demandOption: true,
      describe: 'Registry to prune, e.g. gcr.io/my-project or us-docker.pkg.dev/my-project/images',
      type: 'string',
    },

    verbose: { alias: 'v', default: false, describe: 'More logging', type: 'boolean' },
  })
  .help()
  .parseSync()

const debug = argv.verbose
const git = new Git({ debug: false, source: argv.debugCwd })
const gcr = new Gcr({ debug: false, repository: argv.repository, source: argv.debugCwd })
const log = Logger.get('gcrCleanup', debug)

if (argv.dry) {
  log.info('!!!! Dry run')
}

let packageUris: string[]
if (argv.packages) {
  packageUris = argv.packages.map((pkg: string) => `${gcr.repo()}/${pkg}`)
} else {
  packageUris = gcr.packageUris()
}

function display(pkgVersion: PackageVersion, count: number) {
  log.info(
    `\t${count < 10 ? ` ${count}` : count}: ${pkgVersion.lastTagCommitDate.toUTCString()} ${
      pkgVersion.digest
    } tags: ${pkgVersion.tags.join(', ')}`,
  )
}

// for safety, this requires a pull to ensure we have all commits locally to resolve the commit date
git.fetch()

packageUris.forEach((packageUri) => {
  log.info(`Resolving commit dates for ${packageUri}...`)
  const packageVersions = resolveLastTagCommitDates(git, gcr.packageVersions(packageUri))

  log.debug('packageVersions before sorting:', packageVersions)
  // newest to oldest
  // packageVersions = packageVersions.sort(createDateComparator(o => o.lastTagCommitDate)).reverse()
  const options = {
    minBuilds: argv.minBuilds,
    minCanaryReleases: argv.minCanaryReleases,
    minDays: argv.minDays,
    minReleases: argv.minReleases,
  }
  const categorized = categorizeCleanup(packageVersions, options)

  let count = 0
  log.debug('categorized:', categorized)
  log.info(
    `Processing ${packageUri} (minBuilds: ${argv.minBuilds} minDays: ${argv.minDays} minReleases: ${argv.minReleases} minCanaryReleases: ${argv.minCanaryReleases})`,
  )
  log.info(`Retaining canary releases:`)
  Object.values(categorized.canaryReleases).forEach((pkgVersion) => {
    count++
    display(pkgVersion, count)
  })

  log.info(`Retaining releases:`)
  count = 0
  Object.values(categorized.releases).forEach((pkgVersion) => {
    count++
    display(pkgVersion, count)
  })

  log.info(`Retaining builds:`)
  count = 0
  Object.values(categorized.builds).forEach((pkgVersion) => {
    count++
    display(pkgVersion, count)
  })

  log.info(`Deleting${argv.dry ? ' (dry)' : ''}:`)
  count = 0
  Object.values(categorized.delete).forEach((pkgVersion) => {
    count++
    display(pkgVersion, count)
    if (argv.dry) {
      // log.info('skipped - dry')
    } else {
      gcr.deletePackageVersion(packageUri, pkgVersion.digest)
    }
  })
})
