import { Logger } from '@alienfast/logger'

import { Git } from './Git.ts'

/**
 * Determine if the current branch is a candidate for release.
 * Returns true for main, master, develop, or any branch containing 'release'.
 */
export const isReleasableBranch = (options?: { debug: boolean }): boolean => {
  const { debug } = options || { debug: false }
  const log = Logger.get('isReleasableBranch', debug)
  const git = new Git({ debug })
  const branch = git.sourceBranch()
  const isReleasable =
    branch === 'master' || branch === 'main' || branch === 'develop' || branch.includes('release')

  log.debug('isReleasableBranch', branch, isReleasable)
  return isReleasable
}
