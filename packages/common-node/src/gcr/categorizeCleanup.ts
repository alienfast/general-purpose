import { Logger } from '@alienfast/logger'
import { subDays } from 'date-fns'

import { createDateComparator } from './createDateComparator.ts'
import type { PackageVersion } from './PackageVersion.ts'

const log = Logger.get('categorizeCleanup', 'debug')

export interface PackageVersionMap {
  [key: string]: PackageVersion
}

export interface CategorizedPackageVersions {
  delete: PackageVersionMap
  builds: PackageVersionMap
  releases: PackageVersionMap
  canaryReleases: PackageVersionMap
}

interface Options {
  minDays: number
  minBuilds: number
  minReleases: number
  minCanaryReleases: number
  now?: Date
}

export const categorizeCleanup = (packageVersions: PackageVersion[], options: Options) => {
  const result: CategorizedPackageVersions = {
    builds: {},
    canaryReleases: {},
    delete: {},
    releases: {},
  }
  // newest to oldest
  packageVersions.sort(createDateComparator((o: PackageVersion) => o.lastTagCommitDate)).reverse()
  // log.debug('sorted', packageVersions)

  const minDate = subDays(options.now || new Date(), options.minDays)

  // 1. keep minCanaryReleases
  for (const pv of packageVersions) {
    // process canary releases
    if (pv.isCanaryRelease()) {
      if (Object.keys(result.canaryReleases).length < options.minCanaryReleases) {
        // maintain canary release if not enough
        result.canaryReleases[pv.digest] = pv
        log.debug('keep minCanaryReleases:', options.minCanaryReleases, pv.digest)
      } else if (pv.lastTagCommitDate.getTime() >= minDate.getTime()) {
        // maintain canary release if newer than minDate
        result.canaryReleases[pv.digest] = pv
        log.debug('keep minDate:', options.minDays, pv.digest)
      } else {
        // delete any old canary releases
        result.delete[pv.digest] = pv
        log.debug('delete', pv.digest)
      }
    }
  }

  // 2. keep minReleases
  for (const pv of packageVersions) {
    // process regular releases
    if (pv.isRegularRelease()) {
      if (Object.keys(result.releases).length < options.minReleases) {
        // maintain release if not enough
        result.releases[pv.digest] = pv
        log.debug('keep minReleases:', options.minReleases, pv.digest)
      } else if (pv.lastTagCommitDate.getTime() >= minDate.getTime()) {
        // maintain release if newer than minDate
        result.releases[pv.digest] = pv
        log.debug('keep minDate:', options.minDays, pv.digest)
      } else {
        // delete any old releases
        result.delete[pv.digest] = pv
        log.debug('delete', pv.digest)
      }
    }
  }

  // 3. keep last minImages
  for (const pv of packageVersions) {
    // process other images not in releases or canary releases
    if (
      !pv.isRelease() &&
      !result.releases[pv.digest] &&
      !result.canaryReleases[pv.digest] &&
      !result.delete[pv.digest]
    ) {
      if (Object.keys(result.builds).length < options.minBuilds) {
        // maintain release if not enough
        result.builds[pv.digest] = pv
        log.debug('keep minReleases:', options.minReleases, pv.digest)
      } else if (pv.lastTagCommitDate.getTime() >= minDate.getTime()) {
        // maintain release if newer than minDate
        result.builds[pv.digest] = pv
        log.debug('keep minDate:', options.minDays, pv.digest)
      } else {
        // delete any old builds
        result.delete[pv.digest] = pv
        log.debug('delete', pv.digest)
      }
    }
  }

  return result
}
