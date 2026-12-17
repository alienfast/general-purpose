import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'

import { execaSync } from 'execa'
import { afterEach, describe, expect, it } from 'vitest'

import { assertEnvVariable } from './assertEnvVariable.ts'
import { Git } from './Git.ts'

/**
 * Exercises `commitHashes` and `tagsByCommit` against real scratch repos — what
 * `--topo-order`/`--ancestry-path` and `--sort=-v:refname` change is only observable in actual git behavior.
 */

const dirsToClean: string[] = []

afterEach(() => {
  const failures: unknown[] = []
  for (const dir of [...dirsToClean]) {
    try {
      fs.rmSync(dir, { force: true, recursive: true })
      dirsToClean.splice(dirsToClean.indexOf(dir), 1)
    } catch (error) {
      failures.push(error)
    }
  }
  if (failures.length > 0) {
    throw failures[0]
  }
}, 30_000)

function scratchRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'git-test-'))
  dirsToClean.push(dir)
  run(dir, ['init', '-q', '-b', 'main'])
  run(dir, ['config', 'user.email', 'test@example.test'])
  run(dir, ['config', 'user.name', 'Test'])
  return dir
}

// execa's extendEnv defaults to true, which would hand every arm the developer's ambient environment — an
// exported GIT_DIR would redirect a "scratch" commit into a real repo, and a global commit.gpgsign=true would
// sign it. extendEnv: false plus GIT_CONFIG_GLOBAL/GIT_CONFIG_SYSTEM pointed at /dev/null keeps each arm reading
// only the config it creates itself, regardless of the developer's HOME or git config. The caller's env is spread first so those
// three keys always win — that is the whole guarantee: a call site could still reach git through GIT_DIR or a GIT_CONFIG_COUNT triple.
function run(dir: string, args: string[], env: Record<string, string> = {}): string {
  const gitEnv: Record<string, string> = {
    ...env,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_SYSTEM: '/dev/null',
    PATH: assertEnvVariable('PATH'),
  }
  return execaSync('git', args, { cwd: dir, env: gitEnv, extendEnv: false }).stdout
}

function commitFile(dir: string, name: string, content: string, date?: string): string {
  fs.writeFileSync(path.join(dir, name), content)
  run(dir, ['add', '.'])
  const dateEnv: Record<string, string> = date
    ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date }
    : {}
  run(dir, ['commit', '-q', '-m', content], dateEnv)
  return run(dir, ['rev-parse', 'HEAD']).trim()
}

// Every arm builds a scratch repo and drives it through real `git`, one blocking `execaSync` per setup command, commit and query, so an
// arm's duration tracks machine load rather than the code under test and
// can exceed vitest's 5s default. It does not bound a hung `git`: vitest checks a synchronous body's elapsed time only after it returns.
describe('Git', { timeout: 30_000 }, () => {
  describe('commitHashes', () => {
    it('orders by topology rather than commit date, so a back-dated branch commit stays after its parent', () => {
      const dir = scratchRepo()

      const base = commitFile(dir, 'f.txt', 'base', '2024-01-01T00:00:00')
      run(dir, ['checkout', '-q', '-b', 'feature'])
      const feature = commitFile(dir, 'f.txt', 'feature-backdated', '2023-06-01T00:00:00')
      run(dir, ['checkout', '-q', 'main'])
      const main2 = commitFile(dir, 'g.txt', 'main2', '2024-02-01T00:00:00')
      run(dir, ['merge', '-q', '--no-ff', '-m', 'merge', 'feature'])
      const merge = run(dir, ['rev-parse', 'HEAD']).trim()

      const git = new Git({ source: dir })
      expect(git.commitHashes(`${base}..HEAD`)).toStrictEqual([main2, feature, merge])
    })

    it('resolves a non-descendant range to no commits rather than the unrelated commits it can still reach', () => {
      const dir = scratchRepo()

      commitFile(dir, 'f.txt', 'base')
      commitFile(dir, 'f.txt', 'r1')
      run(dir, ['checkout', '-q', '-b', 'side'])
      commitFile(dir, 's.txt', 'side1')
      run(dir, ['checkout', '-q', 'main'])
      commitFile(dir, 'f.txt', 'r2')
      commitFile(dir, 'f.txt', 'r3')
      commitFile(dir, 'f.txt', 'tip')

      const git = new Git({ source: dir })
      expect(git.commitHashes('side..main')).toStrictEqual([])
    })

    it('still returns the range when the start point genuinely is an ancestor', () => {
      const dir = scratchRepo()

      const base = commitFile(dir, 'f.txt', 'base')
      const next = commitFile(dir, 'f.txt', 'next')

      const git = new Git({ source: dir })
      expect(git.commitHashes(`${base}..HEAD`)).toStrictEqual([next])
    })
  })

  describe('tagsByCommit', () => {
    it('keeps the higher version when two tags mark the same commit', () => {
      const dir = scratchRepo()

      commitFile(dir, 'f.txt', 'base')
      run(dir, ['tag', 'v1.0.0'])
      run(dir, ['tag', 'v2.0.0'])

      const git = new Git({ source: dir })
      const commit = run(dir, ['rev-parse', 'HEAD']).trim()
      expect(git.tagsByCommit('v*').get(commit)).toBe('v2.0.0')
    })

    it('peels an annotated tag to the commit it marks, and passes a lightweight tag through unchanged', () => {
      const dir = scratchRepo()

      const lightweightCommit = commitFile(dir, 'f.txt', 'base')
      run(dir, ['tag', 'v1.0.0'])
      commitFile(dir, 'f.txt', 'next')
      run(dir, ['tag', '-a', 'v2.0.0', '-m', 'annotated'])
      const annotatedCommit = run(dir, ['rev-parse', 'HEAD']).trim()

      const git = new Git({ source: dir })
      const tags = git.tagsByCommit('v*')
      expect(tags.get(annotatedCommit)).toBe('v2.0.0')
      expect(tags.get(lightweightCommit)).toBe('v1.0.0')
    })
  })
})
