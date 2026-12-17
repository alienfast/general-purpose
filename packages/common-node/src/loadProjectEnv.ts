import { execSync } from 'node:child_process'
import * as path from 'node:path'
import * as process from 'node:process'
import { Logger } from '@alienfast/logger'
import dotenvx from '@dotenvx/dotenvx'
import * as File from './File.ts'

/**
 * Get the git repository root directory synchronously.
 */
function getGitRoot(cwd: string): string {
  return execSync('git rev-parse --show-toplevel', {
    cwd,
    encoding: 'utf8',
  }).trim()
}

/**
 * Load the .env files inside the project directory.
 *
 * Walks from monorepoRoot to cwd, loading .env and .env.local at each level.
 * This ensures that .env files closer to cwd overload those further away.
 *
 * @param debug
 * @param cwd
 */
export function loadProjectEnv(debug: boolean, cwd = process.cwd()) {
  const log = Logger.get('loadProjectEnv', debug)
  const monorepoRoot = getGitRoot(cwd)

  // Build list of directories from monorepoRoot to cwd (inclusive)
  const directories: string[] = []
  let current = path.resolve(cwd)
  const root = path.resolve(monorepoRoot)

  // Walk up from cwd to monorepoRoot
  while (current.startsWith(root)) {
    directories.unshift(current)
    if (current === root) {
      break
    }
    const parent = path.dirname(current)
    if (parent === current) {
      // Reached filesystem root without finding monorepoRoot
      break
    }
    current = parent
  }

  // Load .env and .env.local from each directory (monorepoRoot to cwd)
  for (const dir of directories) {
    const envPath = path.join(dir, '.env')
    if (File.exists(envPath)) {
      log.debug(`Loading ${envPath}`)
      dotenvx.config({ overload: true, path: envPath, quiet: true })
    }

    const envLocalPath = path.join(dir, '.env.local')
    if (File.exists(envLocalPath)) {
      log.debug(`Loading ${envLocalPath}`)
      dotenvx.config({ overload: true, path: envLocalPath, quiet: true })
    }
  }
}
