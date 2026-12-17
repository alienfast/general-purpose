import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import * as process from 'node:process'

import { execa } from 'execa'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { ShellError } from '../BaseShell.ts'
import { Gcr } from './Gcr.ts'

/**
 * Drives `Gcr` through a fake `gcloud` on PATH that records its arguments and replays gcloud's real stdout and stderr shapes, so the command
 * family chosen per registry host and the already-deleted tolerance are exercised end to end (execa, the result, the stderr match) rather than
 * on a stubbed result object.
 */

const FAKE_GCLOUD = `#!/bin/sh
printf '%s\\n' "$*" >> "$FAKE_GCLOUD_ARGS"
printf '%s\\n' "$FAKE_GCLOUD_STDOUT"
printf '%s\\n' "$FAKE_GCLOUD_STDERR" >&2
exit "$FAKE_GCLOUD_EXIT"
`

const NOT_FOUND = `Digests:
- gcr.io/test-project/api@sha256:abc
ERROR: (gcloud.container.images.delete) Not found: response: {'docker-distribution-api-version': 'registry/2.0', 'status': 404}
Manifest not found: sha256:abc: None`

const DENIED = `ERROR: (gcloud.container.images.delete) Permission denied: response: {'status': 403}`

const ARTIFACT_NOT_FOUND = `ERROR: (gcloud.artifacts.docker.images.delete) NOT_FOUND: Requested entity was not found.`

// gcloud's stderr deleting the provenance attestation a retained OCI index lists (digests shortened).
const REFERENCED_BY_INDEX = `Digests:
- us-docker.pkg.dev/test-project/stg/api@sha256:fc94
Delete request issued.
Waiting for operation [projects/test-project/locations/us/operations/e5b4] to complete...
......failed.
ERROR: (gcloud.artifacts.docker.images.delete) manifest is referenced by parent manifests: failed precondition manifest has referenced parents: api/manifests/sha256:6c8c`

const PRODUCTION = 'gcr.io/test-project'
const STAGING = 'us-docker.pkg.dev/test-project/stg'

let fakeBin: string
let argsFile: string
let originalPath: string | undefined

beforeAll(async () => {
  fakeBin = fs.mkdtempSync(path.join(os.tmpdir(), 'gcr-test-'))
  argsFile = path.join(fakeBin, 'args')
  const stub = path.join(fakeBin, 'gcloud')
  fs.writeFileSync(stub, FAKE_GCLOUD, { mode: 0o755 })
  originalPath = process.env.PATH
  process.env.PATH = `${fakeBin}${path.delimiter}${originalPath ?? ''}`
  process.env.FAKE_GCLOUD_ARGS = argsFile

  // A fresh executable's first exec can wait seconds in the OS's machine-wide scan queue under load: pay it here, under the hook's timeout, not in the first
  // test's 5s. A spawn failure leaves `exitCode` undefined, so asserting it fails the hook instead of silently leaving the scan to the first gcloud test.
  const warm = await execa(stub, [], {
    env: { FAKE_GCLOUD_EXIT: '0', FAKE_GCLOUD_STDERR: '', FAKE_GCLOUD_STDOUT: 'warm' },
    reject: false,
    timeout: 45_000,
  })
  expect(warm.exitCode, `warm-up of ${stub}: ${warm.shortMessage}`).toBe(0)
  expect(warm.stdout).toBe('warm')
}, 60_000)

afterAll(() => {
  process.env.PATH = originalPath
  fs.rmSync(fakeBin, { force: true, recursive: true })
})

beforeEach(() => {
  fs.rmSync(argsFile, { force: true })
  fakeGcloud(0, '', '')
})

function fakeGcloud(exit: number, stderr: string, stdout = ''): void {
  process.env.FAKE_GCLOUD_EXIT = String(exit)
  process.env.FAKE_GCLOUD_STDERR = stderr
  process.env.FAKE_GCLOUD_STDOUT = stdout
}

function gcloudCalls(): string[] {
  return fs.readFileSync(argsFile, 'utf8').trim().split('\n')
}

const gcr = new Gcr({ repository: PRODUCTION })
const stagingGcr = new Gcr({ repository: STAGING })
const packageUri = `${PRODUCTION}/api`

describe('Gcr.repo', () => {
  it('returns the configured repository', () => {
    expect(gcr.repo()).toBe(PRODUCTION)
    expect(stagingGcr.repo()).toBe(STAGING)
  })
})

describe('Gcr repository validation', () => {
  it.each([
    ['an empty string', ''],
    ['a bare gcr.io host', 'gcr.io'],
    ['a bare gcr.io host with a trailing slash', 'gcr.io/'],
    ['a gcr.io path with an image segment', 'gcr.io/test-project/api'],
    ['an Artifact Registry host with no repository', 'us-docker.pkg.dev/test-project'],
    ['an Artifact Registry path with an image segment', `${STAGING}/api`],
    ['a foreign host', 'docker.io/test-project'],
  ])('rejects %s', (_label, repository) => {
    expect(() => new Gcr({ repository })).toThrow(
      `Unrecognized image repository ${JSON.stringify(repository)}`,
    )
  })

  it.each([
    PRODUCTION,
    'us.gcr.io/test-project',
    'eu.gcr.io/test-project',
    'asia.gcr.io/test-project',
    STAGING,
    'europe-west1-docker.pkg.dev/other-proj/staging',
  ])('accepts %s', (repository) => {
    expect(new Gcr({ repository }).repo()).toBe(repository)
  })
})

describe('Gcr.packageUris', () => {
  it('lists a gcr.io repository with --repository', () => {
    fakeGcloud(0, '', JSON.stringify([{ name: `${PRODUCTION}/api` }]))
    expect(gcr.packageUris()).toEqual([`${PRODUCTION}/api`])
    expect(gcloudCalls()).toEqual([
      `container images --format json list --repository=${PRODUCTION}`,
    ])
  })

  it('lists any Artifact Registry location, project and repository through the artifacts command', () => {
    const europe = new Gcr({ repository: 'europe-west1-docker.pkg.dev/other-proj/staging' })
    fakeGcloud(0, '', '[]')
    expect(europe.packageUris()).toEqual([])
    expect(gcloudCalls()).toEqual([
      'artifacts docker images list europe-west1-docker.pkg.dev/other-proj/staging --format json',
    ])
  })

  it('lists an Artifact Registry repository and dedupes its per-digest rows into image paths', () => {
    fakeGcloud(
      0,
      '',
      JSON.stringify([
        { package: `${STAGING}/api`, version: 'sha256:a' },
        { package: `${STAGING}/app`, version: 'sha256:b' },
        { package: `${STAGING}/api`, version: 'sha256:c' },
      ]),
    )
    expect(stagingGcr.packageUris()).toEqual([`${STAGING}/api`, `${STAGING}/app`])
    expect(gcloudCalls()).toEqual([`artifacts docker images list ${STAGING} --format json`])
  })
})

describe('Gcr.packageVersions', () => {
  // Rows are neither oldest-first nor newest-first, so only the date mapping into the sort can produce newest first.
  it('reads gcr.io versions newest first', () => {
    fakeGcloud(
      0,
      '',
      JSON.stringify([
        { digest: 'sha256:mid', tags: ['a'], timestamp: { datetime: '2026-02-01T00:00:00' } },
        { digest: 'sha256:new', tags: ['b'], timestamp: { datetime: '2026-03-01T00:00:00' } },
        { digest: 'sha256:old', tags: ['c'], timestamp: { datetime: '2026-01-01T00:00:00' } },
      ]),
    )
    expect(gcr.packageVersions(packageUri).map((v) => v.digest)).toEqual([
      'sha256:new',
      'sha256:mid',
      'sha256:old',
    ])
    expect(gcloudCalls()).toEqual([`container images --format json list-tags ${packageUri}`])
  })

  it('reads Artifact Registry versions newest first, with tags', () => {
    fakeGcloud(
      0,
      '',
      JSON.stringify([
        { createTime: '2026-02-01T00:00:00Z', tags: ['a'], version: 'sha256:mid' },
        { createTime: '2026-03-01T00:00:00Z', tags: ['b', 'c'], version: 'sha256:new' },
        { createTime: '2026-01-01T00:00:00Z', tags: ['d'], version: 'sha256:old' },
      ]),
    )
    const versions = stagingGcr.packageVersions(`${STAGING}/api`)
    expect(versions.map((v) => v.digest)).toEqual(['sha256:new', 'sha256:mid', 'sha256:old'])
    expect(versions[0]?.tags).toEqual(['b', 'c'])
    expect(gcloudCalls()).toEqual([
      `artifacts docker images list ${STAGING}/api --include-tags --format json`,
    ])
  })
})

describe('Gcr.deletePackageVersion', () => {
  it('returns when gcloud deletes the digest', () => {
    fakeGcloud(0, 'Deleted [gcr.io/test-project/api@sha256:abc].')
    expect(() => gcr.deletePackageVersion(packageUri, 'sha256:abc')).not.toThrow()
  })

  it('treats a digest gcloud no longer finds as already deleted', () => {
    fakeGcloud(1, NOT_FOUND)
    expect(() => gcr.deletePackageVersion(packageUri, 'sha256:abc')).not.toThrow()
  })

  it.each([
    ['the API message', ARTIFACT_NOT_FOUND],
    ['the bare status code', 'ERROR: (gcloud.artifacts.docker.images.delete) NOT_FOUND'],
  ])(
    'treats an Artifact Registry digest the API no longer finds as already deleted: %s',
    (_label, stderr) => {
      fakeGcloud(1, stderr)
      expect(() => stagingGcr.deletePackageVersion(`${STAGING}/api`, 'sha256:abc')).not.toThrow()
    },
  )

  it('keeps an Artifact Registry digest an image index still references', () => {
    fakeGcloud(1, REFERENCED_BY_INDEX)
    expect(() => stagingGcr.deletePackageVersion(`${STAGING}/api`, 'sha256:fc94')).not.toThrow()
  })

  it('still throws for any other failure', () => {
    fakeGcloud(1, DENIED)
    expect(() => gcr.deletePackageVersion(packageUri, 'sha256:abc')).toThrow(ShellError)
  })

  it('deletes a gcr.io digest with its tags through the container command', () => {
    gcr.deletePackageVersion(packageUri, 'sha256:abc')
    expect(gcloudCalls()).toEqual([
      `container images delete ${packageUri}@sha256:abc --force-delete-tags --quiet`,
    ])
  })

  it('deletes an Artifact Registry digest with its tags through the artifacts command', () => {
    stagingGcr.deletePackageVersion(`${STAGING}/api`, 'sha256:abc')
    expect(gcloudCalls()).toEqual([
      `artifacts docker images delete ${STAGING}/api@sha256:abc --delete-tags --quiet`,
    ])
  })
})

describe('Gcr.addTag', () => {
  it('tags a gcr.io image through the container command', () => {
    gcr.addTag(packageUri, 'abc', 'release-1.2.3')
    expect(gcloudCalls()).toEqual([
      `container images add-tag ${packageUri}:abc ${packageUri}:release-1.2.3 --quiet`,
    ])
  })

  it('tags an Artifact Registry image through the artifacts command', () => {
    stagingGcr.addTag(`${STAGING}/api`, 'abc', 'release-1.2.3')
    expect(gcloudCalls()).toEqual([
      `artifacts docker tags add ${STAGING}/api:abc ${STAGING}/api:release-1.2.3 --quiet`,
    ])
  })
})
