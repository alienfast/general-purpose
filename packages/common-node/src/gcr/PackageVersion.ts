export class PackageVersion {
  public digest: string
  public tags: string[]
  public lastTagCommitDate: Date
  public pushDate: Date

  constructor(args: { digest: string; tags: string[]; lastTagCommitDate?: Date; pushDate: Date }) {
    this.digest = args.digest
    this.tags = args.tags
    this.pushDate = args.pushDate

    // default
    this.lastTagCommitDate = args.lastTagCommitDate || args.pushDate
  }

  public isRelease() {
    for (const tag of this.tags) {
      // process any commit hashes (exclude release tags e.g. release-12.12.1233)
      if (tag.includes('release-')) {
        return true
      }
    }
    return false
  }

  public isCanaryRelease() {
    // Match tags containing '-canary.' (covers both '--canary.' and '-canary.' formats)
    for (const tag of this.tags) {
      if (tag.includes('-canary.')) {
        return true
      }
    }
    return false
  }

  public isRegularRelease() {
    // Match tags with 'release-' but NOT '-canary.'
    for (const tag of this.tags) {
      if (tag.includes('release-') && !tag.includes('-canary.')) {
        return true
      }
    }
    return false
  }
}
