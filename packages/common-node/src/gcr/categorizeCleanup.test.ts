import { Logger } from '@alienfast/logger'
import { subDays } from 'date-fns'
import { describe, expect, it } from 'vitest'

import { categorizeCleanup } from './categorizeCleanup.ts'
import { PackageVersion } from './PackageVersion.ts'

const log = Logger.get('categorizeCleanupTest', 'debug')

function genReleases(count: number, now: Date) {
  const pvs: PackageVersion[] = []
  let subtractDays = count
  for (let i = 1; i <= count; i++) {
    pvs.push(
      new PackageVersion({
        digest: `digest-r-${i}`,
        lastTagCommitDate: subDays(now, subtractDays),
        pushDate: subDays(now, subtractDays),
        tags: [`hash-r-${i}`, `release-${i}`],
      }),
    )
    subtractDays--
  }
  return pvs
}

function genBuilds(count: number, now: Date) {
  const pvs: PackageVersion[] = []
  let subtractDays = count
  for (let i = 1; i <= count; i++) {
    pvs.push(
      new PackageVersion({
        digest: `digest-b-${i}`,
        lastTagCommitDate: subDays(now, subtractDays),
        pushDate: subDays(now, subtractDays),
        tags: [`hash-b-${i}`],
      }),
    )
    subtractDays--
  }
  return pvs
}

function genCanaryReleases(count: number, now: Date) {
  const pvs: PackageVersion[] = []
  let subtractDays = count
  for (let i = 1; i <= count; i++) {
    pvs.push(
      new PackageVersion({
        digest: `digest-c-${i}`,
        lastTagCommitDate: subDays(now, subtractDays),
        pushDate: subDays(now, subtractDays),
        tags: [`hash-c-${i}`, `release-3.2.${i}--canary.88.${12800 + i}.0`],
      }),
    )
    subtractDays--
  }
  return pvs
}

describe('categorizeCleanupTest', () => {
  const now = new Date('2019-03-01T22:00:00.000Z') // 4pm cst
  describe('releases', () => {
    it.concurrent('keep minReleases', () => {
      const c = categorizeCleanup(genReleases(1, now), {
        minBuilds: 0,
        minCanaryReleases: 0,
        minDays: 0,
        minReleases: 1,
        now,
      })

      log.debug(c)
      expect(Object.keys(c.builds).length).toStrictEqual(0)
      expect(Object.keys(c.delete).length).toStrictEqual(0)
      expect(Object.keys(c.releases).length).toStrictEqual(1)
    })

    it.concurrent('keep release based on minDays', () => {
      const c = categorizeCleanup(genReleases(1, now), {
        minBuilds: 0,
        minCanaryReleases: 0,
        minDays: 1,
        minReleases: 0,
        now,
      })

      log.debug(c)
      expect(Object.keys(c.builds).length).toStrictEqual(0)
      expect(Object.keys(c.delete).length).toStrictEqual(0)
      expect(Object.keys(c.releases).length).toStrictEqual(1)
    })

    it.concurrent('delete more than minReleases', () => {
      const c = categorizeCleanup(genReleases(2, now), {
        minBuilds: 0,
        minCanaryReleases: 0,
        minDays: 0,
        minReleases: 1,
        now,
      })

      log.debug(c)
      expect(Object.keys(c.builds).length).toStrictEqual(0)
      expect(Object.keys(c.delete).length).toStrictEqual(1)
      expect(Object.keys(c.releases).length).toStrictEqual(1)

      expect(Object.keys(c.delete)[0]).toStrictEqual('digest-r-1')
    })

    it.concurrent('delete more than minReleases 2', () => {
      const c = categorizeCleanup(genReleases(3, now), {
        minBuilds: 0,
        minCanaryReleases: 0,
        minDays: 0,
        minReleases: 2,
        now,
      })

      log.debug(c)
      expect(Object.keys(c.builds).length).toStrictEqual(0)
      expect(Object.keys(c.delete).length).toStrictEqual(1)
      expect(Object.keys(c.releases).length).toStrictEqual(2)

      expect(Object.keys(c.delete)[0]).toStrictEqual('digest-r-1')
    })
  })

  // builds
  describe('builds', () => {
    it.concurrent('keep more than minBuilds', () => {
      const c = categorizeCleanup(genBuilds(1, now), {
        minBuilds: 1,
        minCanaryReleases: 0,
        minDays: 0,
        minReleases: 0,
        now,
      })

      log.debug(c)
      expect(Object.keys(c.releases).length).toStrictEqual(0)
      expect(Object.keys(c.delete).length).toStrictEqual(0)
      expect(Object.keys(c.builds).length).toStrictEqual(1)
    })

    it.concurrent('keep release based on minDays', () => {
      const c = categorizeCleanup(genBuilds(1, now), {
        minBuilds: 0,
        minCanaryReleases: 0,
        minDays: 1,
        minReleases: 0,
        now,
      })

      log.debug(c)
      expect(Object.keys(c.releases).length).toStrictEqual(0)
      expect(Object.keys(c.delete).length).toStrictEqual(0)
      expect(Object.keys(c.builds).length).toStrictEqual(1)
    })

    it.concurrent('delete more than minBuilds', () => {
      const c = categorizeCleanup(genBuilds(2, now), {
        minBuilds: 1,
        minCanaryReleases: 0,
        minDays: 0,
        minReleases: 0,
        now,
      })

      log.debug(c)
      expect(Object.keys(c.releases).length).toStrictEqual(0)
      expect(Object.keys(c.delete).length).toStrictEqual(1)
      expect(Object.keys(c.builds).length).toStrictEqual(1)

      expect(Object.keys(c.delete)[0]).toStrictEqual('digest-b-1')
    })

    it.concurrent('delete more than minBuilds 2', () => {
      const c = categorizeCleanup(genBuilds(3, now), {
        minBuilds: 2,
        minCanaryReleases: 0,
        minDays: 0,
        minReleases: 0,
        now,
      })

      log.debug(c)
      expect(Object.keys(c.releases).length).toStrictEqual(0)
      expect(Object.keys(c.delete).length).toStrictEqual(1)
      expect(Object.keys(c.builds).length).toStrictEqual(2)

      expect(Object.keys(c.delete)[0]).toStrictEqual('digest-b-1')
    })
  })

  describe('canaryReleases', () => {
    it.concurrent('keep minCanaryReleases', () => {
      const c = categorizeCleanup(genCanaryReleases(1, now), {
        minBuilds: 0,
        minCanaryReleases: 1,
        minDays: 0,
        minReleases: 0,
        now,
      })

      expect(Object.keys(c.builds).length).toStrictEqual(0)
      expect(Object.keys(c.delete).length).toStrictEqual(0)
      expect(Object.keys(c.releases).length).toStrictEqual(0)
      expect(Object.keys(c.canaryReleases).length).toStrictEqual(1)
    })

    it.concurrent('delete more than minCanaryReleases', () => {
      const c = categorizeCleanup(genCanaryReleases(3, now), {
        minBuilds: 0,
        minCanaryReleases: 2,
        minDays: 0,
        minReleases: 0,
        now,
      })

      expect(Object.keys(c.builds).length).toStrictEqual(0)
      expect(Object.keys(c.delete).length).toStrictEqual(1)
      expect(Object.keys(c.releases).length).toStrictEqual(0)
      expect(Object.keys(c.canaryReleases).length).toStrictEqual(2)
      expect(Object.keys(c.delete)[0]).toStrictEqual('digest-c-1')
    })
  })

  describe('edge cases', () => {
    it.concurrent('should not reclassify deleted canaries as builds', () => {
      // Tag without 'release-' prefix but with '--canary.'
      const pv = new PackageVersion({
        digest: 'digest-canary-no-release',
        lastTagCommitDate: subDays(now, 10), // old
        pushDate: subDays(now, 10),
        tags: ['abc--canary.1'],
      })

      const c = categorizeCleanup([pv], {
        minBuilds: 5,
        minCanaryReleases: 0,
        minDays: 5,
        minReleases: 0,
        now,
      })

      expect(c.delete['digest-canary-no-release']).toBeDefined()
      expect(c.builds['digest-canary-no-release']).toBeUndefined()
      expect(c.canaryReleases['digest-canary-no-release']).toBeUndefined()
    })

    it.concurrent('should maintain mutual exclusivity of categories', () => {
      // Mix of releases, canaries, and builds
      const pvs = [...genReleases(2, now), ...genCanaryReleases(2, now), ...genBuilds(2, now)]

      const c = categorizeCleanup(pvs, {
        minBuilds: 1,
        minCanaryReleases: 1,
        minDays: 0,
        minReleases: 1,
        now,
      })

      // Collect all digests from all categories
      const allDigests = [
        ...Object.keys(c.releases),
        ...Object.keys(c.canaryReleases),
        ...Object.keys(c.builds),
        ...Object.keys(c.delete),
      ]

      // Check that no digest appears more than once
      const uniqueDigests = new Set(allDigests)
      expect(allDigests.length).toStrictEqual(uniqueDigests.size)
    })

    it.concurrent('should handle canary releases with release- prefix correctly (double dash)', () => {
      // Old canary release format with double dash
      const pv = new PackageVersion({
        digest: 'digest-standard-canary',
        lastTagCommitDate: subDays(now, 1),
        pushDate: subDays(now, 1),
        tags: ['release-3.2.20--canary.88.12809.0'],
      })

      const c = categorizeCleanup([pv], {
        minBuilds: 0,
        minCanaryReleases: 1,
        minDays: 0,
        minReleases: 0,
        now,
      })

      expect(c.canaryReleases['digest-standard-canary']).toBeDefined()
      expect(c.releases['digest-standard-canary']).toBeUndefined()
      expect(c.builds['digest-standard-canary']).toBeUndefined()
    })

    it.concurrent('should handle canary releases with release- prefix correctly (single dash)', () => {
      // New canary release format with single dash
      const pv = new PackageVersion({
        digest: 'digest-single-dash-canary',
        lastTagCommitDate: subDays(now, 1),
        pushDate: subDays(now, 1),
        tags: ['17bf2547fdba20377adf0d2fa157c3e78358965b', 'release-4.0.0-canary.367.15268'],
      })

      const c = categorizeCleanup([pv], {
        minBuilds: 0,
        minCanaryReleases: 1,
        minDays: 0,
        minReleases: 0,
        now,
      })

      expect(c.canaryReleases['digest-single-dash-canary']).toBeDefined()
      expect(c.releases['digest-single-dash-canary']).toBeUndefined()
      expect(c.builds['digest-single-dash-canary']).toBeUndefined()
    })
  })
})
