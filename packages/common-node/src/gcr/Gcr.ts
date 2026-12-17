import { BaseShell, type BaseShellConfig } from '../BaseShell.ts'
import { createDateComparator } from './createDateComparator.ts'
import { PackageVersion } from './PackageVersion.ts'

export interface GcrConfig extends BaseShellConfig {
  /** The registry path images live under, e.g. `gcr.io/my-project` or `us-docker.pkg.dev/my-project/images`. */
  repository: string
}

interface PackageVersionRaw {
  digest: string
  tags: string[]
  timestamp: {
    datetime: string
    day: number
    hour: number
    microsecond: number
    minute: number
    month: number
    second: number
    year: number
  }
}

interface ArtifactImageRaw {
  createTime: string
  package: string
  tags: string[]
  version: string
}

export type ListResult = [{ name: string }]

// A vanished digest: `gcloud container images delete` prints `Not found: response: {... 'status': 404}` and `Manifest not found: sha256:…`, while
// `gcloud artifacts docker images delete` prints the API's `NOT_FOUND: Requested entity was not found.`
const ALREADY_GONE = /not[ _]found/i

// An untagged manifest an OCI index still lists (the per-platform image or its provenance attestation, pushed before `--provenance=false`) is refused with
// `failed precondition manifest has referenced parents: <index>`. The listing names no parent, so the refusal is the signal the manifest is in use: it goes
// when its index does.
const REFERENCED_BY_INDEX = /manifest has referenced parents/

const GCR_REPOSITORY = /^(?:(?:us|eu|asia)\.)?gcr\.io\/[^/]+$/
const ARTIFACT_REGISTRY_REPOSITORY = /^[a-z0-9-]+-docker\.pkg\.dev\/[^/]+\/[^/]+$/

/**
 * Prunes and tags images in one registry. `gcloud container images` accepts only `*.gcr.io` paths, and the `gcloud artifacts docker images list|delete` and
 * `tags add` subcommands used here only `*-docker.pkg.dev` ones, so the repository's host picks the command family.
 * An unrecognized repository is refused: gcloud resolves an empty `--repository` to `gcr.io/<project>`, which would prune the wrong registry.
 */
export class Gcr extends BaseShell<GcrConfig> {
  constructor(options: Partial<GcrConfig> & Pick<GcrConfig, 'repository'>) {
    super(options)
    const { repository } = this.config
    if (!GCR_REPOSITORY.test(repository) && !ARTIFACT_REGISTRY_REPOSITORY.test(repository)) {
      throw new Error(
        `Unrecognized image repository ${JSON.stringify(repository)}: expected gcr.io/<project> or <location>-docker.pkg.dev/<project>/<repository>`,
      )
    }
  }

  public repo() {
    return this.config.repository
  }

  /**
   *
   * @param {string} packageUri
   * @returns {PackageVersion<>[]} sorted newest to oldest
   */
  public packageVersions(packageUri: string) {
    const result = this.isArtifactRegistry()
      ? this.artifactPackageVersions(packageUri)
      : this.containerPackageVersions(packageUri)

    // oldest to newest
    result.sort(createDateComparator((o: PackageVersion) => o.pushDate))
    // return newest to oldest
    return result.reverse()
  }

  public packageUris() {
    if (this.isArtifactRegistry()) {
      // Artifact Registry lists one row per digest, so the image paths are the distinct `package` values.
      // Without --include-tags this listing reports `tags` as an empty string, so only `package` is read.
      const rows: { package: string }[] = JSON.parse(
        this.exec(
          'gcloud',
          ['artifacts', 'docker', 'images', 'list', this.repo(), '--format', 'json'],
          false,
        ),
      )
      return [...new Set(rows.map((row) => row.package))]
    }

    const result: ListResult = JSON.parse(
      this.exec(
        'gcloud',
        ['container', 'images', '--format', 'json', 'list', `--repository=${this.repo()}`],
        false,
      ),
    )
    const packages: string[] = []
    for (const listResult of result) {
      packages.push(listResult.name)
    }
    return packages
  }

  /**
   * Idempotent: a digest that is already gone counts as deleted. Cleanup may run once per in-flight pipeline, so two
   * overlapping runs prune the same oldest images and the loser's delete comes back 404. A digest an index still references is kept.
   */
  public deletePackageVersion(packageUri: string, digest: string): void {
    const args = this.isArtifactRegistry()
      ? [
          'artifacts',
          'docker',
          'images',
          'delete',
          `${packageUri}@${digest}`,
          '--delete-tags',
          '--quiet',
        ]
      : [
          'container',
          'images',
          'delete',
          `${packageUri}@${digest}`,
          '--force-delete-tags',
          '--quiet',
        ]
    const result = this.resultExec('gcloud', args, true)
    if (this.isSuccessful(result)) {
      return
    }
    if (ALREADY_GONE.test(String(result.stderr))) {
      this.log.warn(`${packageUri}@${digest} is already gone, skipping`)
      return
    }
    if (REFERENCED_BY_INDEX.test(String(result.stderr))) {
      this.log.warn(`${packageUri}@${digest} is still referenced by an image index, keeping it`)
      return
    }
    throw this.failure(result)
  }

  public addTag(packageUri: string, baseTag: string, newTag: string) {
    const args = this.isArtifactRegistry()
      ? [
          'artifacts',
          'docker',
          'tags',
          'add',
          `${packageUri}:${baseTag}`,
          `${packageUri}:${newTag}`,
          '--quiet',
        ]
      : [
          'container',
          'images',
          'add-tag',
          `${packageUri}:${baseTag}`,
          `${packageUri}:${newTag}`,
          '--quiet',
        ]
    return this.exec('gcloud', args, true)
  }

  private isArtifactRegistry() {
    return ARTIFACT_REGISTRY_REPOSITORY.test(this.repo())
  }

  private containerPackageVersions(packageUri: string) {
    const resultRaw: PackageVersionRaw[] = JSON.parse(
      this.exec(
        'gcloud',
        ['container', 'images', '--format', 'json', 'list-tags', packageUri],
        false,
      ),
    )

    return resultRaw.map(
      (pv) =>
        new PackageVersion({
          digest: pv.digest,
          pushDate: new Date(pv.timestamp.datetime),
          tags: pv.tags,
        }),
    )
  }

  private artifactPackageVersions(packageUri: string) {
    const rows: ArtifactImageRaw[] = JSON.parse(
      this.exec(
        'gcloud',
        ['artifacts', 'docker', 'images', 'list', packageUri, '--include-tags', '--format', 'json'],
        false,
      ),
    )

    return rows.map(
      (row) =>
        new PackageVersion({
          digest: row.version,
          pushDate: new Date(row.createTime),
          tags: row.tags,
        }),
    )
  }
}
