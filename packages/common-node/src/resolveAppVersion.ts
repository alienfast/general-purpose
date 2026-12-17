import * as path from 'node:path'

import { findMonorepoRoot } from '@alienfast/find-monorepo-root'

import { readJsonFile } from './File.ts'
import { Git } from './Git.ts'
import { isCI } from './isCI.ts'
import { isDeveloperMode } from './isDeveloperMode.ts'
import { isReleasableBranch } from './isReleasableBranch.ts'

/**
 * Determine version from a monorepo package.json (or commit hash for dev).
 *
 * In CI, always uses package.json version (CI sets canary or release version before building).
 * Locally, uses package.json version for releasable branches, commit hash otherwise.
 */
export const resolveAppVersion = async (options?: { debug: boolean }): Promise<string> => {
  const { debug } = options || { debug: false }

  // find the monorepo root then use package.json to determine version
  const { dir: source } = await findMonorepoRoot(process.cwd())

  const git = new Git({ debug, source })

  // Read version from package.json
  const packageJsonPath = path.join(source, 'package.json')
  const packageJson = readJsonFile(packageJsonPath) as { version: string }
  let appVersion = packageJson.version

  if (isCI()) {
    // CI sets the version in package.json (canary or release) before building
    if (!appVersion || appVersion === '') {
      throw new Error(`Unable to determine app version from ${packageJsonPath}`)
    }
  } else if (!isReleasableBranch({ debug }) || isDeveloperMode()) {
    appVersion = git.commitHash()
  }
  return appVersion
}
