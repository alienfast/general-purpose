import * as path from 'node:path'

import { describe, expect, it } from 'vitest'

import { Npm } from './Npm.ts'

// `Npm#repoVersion` spawns `yarn npm info` through a blocking `execaSync`, so that arm's duration is a process start that tracks machine load and can exceed
// vitest's 5s default.
describe('Npm', { timeout: 30_000 }, () => {
  const npm = new Npm({
    debug: true,

    source: path.resolve(`${__dirname}/../test/build-fixture`),
  })
  it.concurrent('should read package', () => {
    expect(npm.package().name).toBe('@alienfast/build-fixture')
  })

  it.concurrent('source from another directory', () => {
    const n = new Npm({
      debug: true,

      source: path.resolve(`${__dirname}/../test/build-fixture2`),
    })
    expect(n.package().name).toBe('@acme/build-fixture2')
    expect(n.package().version).toBe('1.0.1')
  })

  describe('regex', () => {
    it.concurrent('should filter null dependencies', () => {
      const results = npm._filterDependencies(/@alienfast/, null)
      expect(results.length).toBe(0)
    })

    it.concurrent('should filter optional dependencies', () => {
      const results = npm.filterOptionalDependencies(/@alienfast/)
      expect(results).toContain('@alienfast/ui')
      expect(results.length).toBe(1)
    })

    it.concurrent('should filter dependencies', () => {
      const results = npm.filterDependencies(/@alienfast/)
      expect(results).toContain('@alienfast/common')
      expect(results.length).toBe(1)
    })

    it.concurrent('should filter devDependencies', () => {
      const results = npm.filterDevDependencies(/@alienfast/)
      expect(results).toContain('@alienfast/validation')
      expect(results.length).toBe(1)
    })

    it.concurrent('should filter all dependencies', () => {
      const results = npm.filterAllDependencies(/@alienfast/)
      expect(results).toContain('@alienfast/ui')
      expect(results).toContain('@alienfast/common')
      expect(results).toContain('@alienfast/validation')
      expect(results.length).toBe(3)
    })
  })

  it.concurrent('should get repo version', () => {
    const buildNpm = new Npm({
      debug: true,

      source: path.resolve(`${__dirname}/..`),
    })
    expect(buildNpm.package().name).toBe('@alienfast/common-node')
    expect(buildNpm.repoVersion().length).toBeGreaterThanOrEqual(5)
  })
})
