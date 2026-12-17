import { execaSync } from 'execa'

import { BaseShell, type BaseShellConfig } from './BaseShell.ts'

/**
 * Minimal Git shell wrapper for common operations.
 * Extends BaseShell to provide git-specific commands.
 */
export class Git extends BaseShell<BaseShellConfig> {
  /**
   * Get the full commit hash of HEAD
   */
  public commitHash(): string {
    return this.exec('git', ['rev-parse', 'HEAD'], false)
  }

  /**
   * Get the current branch name
   */
  public sourceBranch(): string {
    return this.exec('git', ['rev-parse', '--abbrev-ref', 'HEAD'], false).replace(/\n/g, '')
  }

  /**
   * Get the commit date for a specific commit hash
   */
  public commitDate(hash: string): Date {
    const dateString = this.exec('git', ['show', '-s', '--format=%ci', hash], false)
    return new Date(dateString)
  }

  /**
   * Fetch from remote repository
   * @param options - Additional options to pass to git fetch
   */
  public fetch(options: string[] = []): void {
    this.exec('git', ['fetch', ...options], true)
  }

  /**
   * Resolve a ref to its full commit hash
   */
  public revParse(ref: string): string {
    return this.exec('git', ['rev-parse', ref], false).trim()
  }

  /**
   * Resolve a ref to its commit hash, or `undefined` if it does not exist — the "no marker recorded yet" case for
   * an out-of-band marker ref, which is expected on the first run and must not throw.
   */
  public resolveRef(ref: string): string | undefined {
    return this.booleanExec('git', ['rev-parse', '--verify', '--quiet', ref])
      ? this.revParse(ref)
      : undefined
  }

  /**
   * Point `ref` at `sha`. For a marker such as a deploy watermark, keep it outside `refs/tags/`: `git describe
   * --tags` with no `--match` treats every lightweight tag as a version candidate, so a marker living there can outrun a
   * real `vX.Y.Z` tag and get misread as one.
   */
  public updateRef(ref: string, sha: string): void {
    this.exec('git', ['update-ref', ref, sha], false)
  }

  public pushRef(ref: string, remote = 'origin'): void {
    this.exec('git', ['push', remote, ref], false)
  }

  /**
   * Fetch every ref under `namespace` (e.g. `refs/markers/*`), overwriting local refs of the same name. A plain
   * `git fetch --tags` never brings these down — they live outside `refs/tags/` by design (see `updateRef`).
   */
  public fetchRefNamespace(namespace: string, remote = 'origin'): void {
    this.exec('git', ['fetch', remote, `+${namespace}:${namespace}`], false)
  }

  public isAncestor(ancestor: string, descendant: string): boolean {
    return this.booleanExec('git', ['merge-base', '--is-ancestor', ancestor, descendant])
  }

  /**
   * Subject lines of every commit in `range`.
   *
   * Full traversal, never `--first-parent`: a branch commit merged with `--no-ff` is reachable only as a second parent, and
   * first-parent traversal would silently drop it.
   *
   * Bypasses `exec`'s stdout/stderr fallback (`BaseShell.logShellOutput` substitutes stderr when stdout is empty)
   * deliberately: for an empty range, git prints nothing to stdout but may still emit a warning to stderr (e.g.
   * an ambiguous refname), and that fallback would hand it to the caller as if it were a commit subject.
   */
  public commitSubjects(range: string): string[] {
    const result = execaSync('git', ['log', '--format=%s', range], { cwd: this.config.source })
    return result.stdout.split('\n').filter((subject) => subject.trim().length > 0)
  }

  /**
   * Full commit hashes in `range`, oldest first — the order a caller needs to find the FIRST tagged commit after a
   * point (`git rev-list`'s default newest-first order would find the last one instead).
   *
   * `--topo-order`: plain `--reverse` sorts by commit date, not DAG order — measured, a back-dated branch commit
   * (an earlier commit date than its own parent) sorts ahead of that parent, which `--topo-order` corrects by
   * never showing a commit before its parents.
   *
   * `--ancestry-path`: for an `A..B` range, restricts to commits that are both descendants of `A` and ancestors
   * of `B`. Without it, when `A` is NOT an ancestor of `B`, the range still returns every commit reachable from `B`
   * but not from `A`, unrelated ones included. `--ancestry-path` collapses the range to empty in that case.
   *
   * Bypasses `exec`'s stdout/stderr fallback for the same reason `commitSubjects` does.
   */
  public commitHashes(range: string): string[] {
    const result = execaSync(
      'git',
      ['rev-list', '--reverse', '--topo-order', '--ancestry-path', range],
      {
        cwd: this.config.source,
      },
    )
    return result.stdout.split('\n').filter((hash) => hash.trim().length > 0)
  }

  /**
   * Every tag matching `pattern` (a `refs/tags/` glob, e.g. `v*`), keyed by the commit it points at. An annotated
   * tag's `%(objectname)` is the tag object itself, not the commit it marks — `%(*objectname)` peels it; a
   * lightweight tag has nothing to peel, so it falls back to `%(objectname)`.
   *
   * `--sort=-v:refname` orders by version, highest first, and the loop below keeps only the first tag seen per
   * commit — so two tags on one commit (e.g. a re-tag) resolve to the higher version. Plain refname order is
   * lexicographic: measured, `v4.0.9` sorts after `v4.0.10` there, so keeping the lexicographically-last tag (as
   * an unconditional overwrite would) picks the lower version.
   */
  public tagsByCommit(pattern: string): Map<string, string> {
    const result = this.exec(
      'git',
      [
        'for-each-ref',
        '--sort=-v:refname',
        '--format=%(objectname) %(*objectname) %(refname:short)',
        `refs/tags/${pattern}`,
      ],
      false,
    )

    const tags = new Map<string, string>()
    for (const line of result.split('\n')) {
      const [objectName, peeledName, tagName] = line.trim().split(' ')
      if (!objectName || !tagName) {
        continue
      }
      const commit = peeledName || objectName
      if (!tags.has(commit)) {
        tags.set(commit, tagName)
      }
    }
    return tags
  }
}
