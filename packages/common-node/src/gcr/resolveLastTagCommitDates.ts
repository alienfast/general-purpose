import { Logger } from '@alienfast/logger'
import { cloneDeep } from 'lodash-es'

import type { Git } from '../Git.ts'
import type { PackageVersion } from './PackageVersion.ts'

const log = Logger.get('resolveLastTagCommitDates', 'info')

/**
 * Resolve the lastTagCommitDate and return array sorted descending
 */
export const resolveLastTagCommitDates = (
  git: Git,
  packageVersions: PackageVersion[],
): PackageVersion[] => {
  const result: PackageVersion[] = cloneDeep(packageVersions) as any

  //
  for (const pv of result) {
    // in case there are no tags on a repo image (manual or error), default it to the push date
    pv.lastTagCommitDate = pv.pushDate

    for (const tag of pv.tags) {
      // process any commit hashes (exclude release tags e.g. release-12.12.1233)
      if (tag && !tag.includes('release-')) {
        let commitDate = new Date(0) // give it an old date to blow away abandoned images from a force push
        try {
          commitDate = git.commitDate(tag)
        } catch (_e) {
          log.warn(
            `Failed to resolve commit date for ${tag}, assuming locally tagged by mistake, abandoned or overwritten by force push.` +
              ` Defaulting to date(0) for purging ${String(commitDate)}.`,
          )
        }
        if (
          !pv.lastTagCommitDate ||
          (pv.lastTagCommitDate && pv.lastTagCommitDate.getTime() < commitDate.getTime())
        ) {
          pv.lastTagCommitDate = commitDate
        }
      }
    }
  }

  return result
}
