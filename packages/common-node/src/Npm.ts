import * as path from 'node:path'

import { clean, load, restore } from 'clean-package'
import { merge } from 'lodash-es'

import { BaseShell, type BaseShellConfig } from './BaseShell.ts'
import * as File from './File.ts'

export interface MapType {
  [key: string]: string
}

export interface Package {
  author: string
  bin?: MapType
  bugs?: MapType
  devDependencies?: MapType
  dependencies?: MapType
  description: string
  files: string[]
  homepage: string
  keywords: string[]
  license: string
  main: string | undefined
  private?: boolean | undefined
  typings: string | undefined
  module: string | undefined
  name: string | undefined
  optionalDependencies?: MapType
  peerDependencies?: MapType
  repository?: MapType
  workspaces?: string[]
  version: string
}

export interface PackageInfo extends Package {
  versions: string[]
  time: MapType
  dist: { integrity: string; shasum: string; tarball: string }
  gitHead: string
}

export interface NpmConfig extends BaseShellConfig {
  bump: string
}

export class Npm extends BaseShell<NpmConfig> {
  private p: Package | undefined
  private cRepoVersion!: string

  constructor(options?: Partial<NpmConfig>) {
    super(merge({ bump: 'patch' }, options))
  }

  /**
   *
   * @param nextVersion - optional - specify if you want to jump versions or know
   *                      specifically which one you want.
   */
  public bump(nextVersion?: string) {
    const pkg = this.package()

    // if nextVersion is given, write new package
    if (nextVersion) {
      pkg.version = nextVersion
      this.writePackage(pkg)
      this.log.info(`Updating package.json to version ${nextVersion}`)
    } else {
      // no version given
      this.exec('npm', ['--no-git-tag-version', 'version', this.config.bump])
    }
    this.p = undefined
  }

  public filterDependencies(filter: RegExp): string[] {
    return this._filterDependencies(filter, this.package().dependencies)
  }

  public filterDevDependencies(filter: RegExp): string[] {
    return this._filterDependencies(filter, this.package().devDependencies)
  }

  public filterOptionalDependencies(filter: RegExp): string[] {
    return this._filterDependencies(filter, this.package().optionalDependencies)
  }

  public filterAllDependencies(filter: RegExp): string[] {
    let packageNames: string[] = []
    packageNames = packageNames.concat(this.filterDependencies(filter))
    packageNames = packageNames.concat(this.filterDevDependencies(filter))
    packageNames = packageNames.concat(this.filterOptionalDependencies(filter))
    return packageNames
  }

  public _filterDependencies(filter: RegExp, dependencies: object | null = null): string[] {
    const results: string[] = []
    if (!dependencies) {
      return results
    }

    for (const name of Object.keys(dependencies)) {
      if (filter.test(name)) {
        results.push(name)
      }
    }
    return results
  }

  public package(): Package {
    if (!this.p) {
      this.p = this.readPackage()
    }
    return this.p
  }

  public packageFile() {
    return path.join(this.config.source, 'package.json')
  }

  public hasPackageFile() {
    return File.exists(this.packageFile())
  }

  public whoami() {
    return this.exec('yarn', ['npm', 'whoami'])
  }

  public publish() {
    this.exec('yarn', ['npm', 'publish'], false)
  }

  public shouldPublish(skipVersionCheck = false) {
    if (this.package().private) {
      this.log.info('skipping - package is private')
      return false
    }
    if (skipVersionCheck) {
      // this.log.debug('skipping version check')
      return true
    }
    return this.package().version !== this.repoVersion()
  }

  public repoVersion() {
    if (!this.cRepoVersion) {
      try {
        this.cRepoVersion = this.info().version
      } catch (_e) {
        this.log.warn('Unable to obtain repo version, setting to 0.0.1')
        this.cRepoVersion = '0.0.1'
      }
    }

    return this.cRepoVersion
  }

  public readPackage(): Package {
    return File.readJsonFile(this.packageFile()) as Package
  }

  public normalizePackageFile() {
    // fresh re-read and write
    this.writePackage(this.readPackage())
  }

  public writePackage(newPackage: object) {
    // add a newline to match the editors (yarn removes it)
    const json = `${JSON.stringify(newPackage, null, 2)}\n`
    File.writeFile(this.packageFile(), json)
  }

  public clean() {
    const cleanFile = this.cleanFile()
    if (File.exists(cleanFile)) {
      const [doc, config] = load(this.packageFile(), cleanFile)
      clean(doc, config)
    }
  }

  public restore() {
    const cleanFile = this.cleanFile()
    if (File.exists(cleanFile)) {
      const [_doc, config] = load(this.packageFile(), cleanFile)
      restore(config)
    }
  }

  public isRoot() {
    return !!this.package().workspaces
  }

  private cleanFile() {
    return path.join(this.config.source, '../..', '.clean-package.json')
  }

  /**
   * @param {string} options
   * @returns {string}
   */
  private info(options: string[] = []): PackageInfo {
    // WARNING - can fail when run within a `yarn` command because yarn remaps the registry and loses authentication token
    //            when going from yarn -> npm environments - it appears.  This unit tests fine but fails on commandline.
    // return this.exec(`npm info ${this.package().name} ${options}`)

    // retry - failing too often
    // let raw
    // let i = 0
    // while (!raw) {
    //   i++
    //   try {
    const raw = this.exec(
      'yarn',
      ['npm', 'info', '--json', this.package().name as string, ...options],
      false,
    )
    //   } catch (e) {
    //     // {"type":"error","data":"An unexpected error occurred: \"Cannot convert undefined or null to object\"."}
    //     if (i > 2) {
    //       throw e
    //     }
    //   }
    // }

    // use yarn instead, since we expect to be run with yarn.
    return JSON.parse(raw as string) as PackageInfo
  }
}
