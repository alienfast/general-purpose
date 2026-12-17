import type { PathOrFileDescriptor, WriteFileOptions } from 'node:fs'
import * as fs from 'node:fs'
import * as path from 'node:path'
import * as process from 'node:process'

import { Logger } from '@alienfast/logger'
import chalk from 'chalk'
import { deleteSync } from 'del'
import findupSync from 'findup-sync' // https://stackoverflow.com/a/39415662/2363935 and types are wrong, see types for del for working types
import globAll from 'glob-all'
import * as yaml from 'js-yaml'
import stripJsonComments from 'strip-json-comments'

const log = Logger.get('File', 'info')

/**
 *
 * @param globs
 */
export function rm(globs: string[], cwd = `${process.cwd()}`) {
  const deletedPaths: string[] = deleteSync(globs, { cwd })

  if (deletedPaths.length) {
    log.info('Deleted files and folders:')
    for (const filepath of deletedPaths) {
      log.info(`    ${filepath}`)
    }
  }
}

export function rmrf(fullPath: string) {
  try {
    fs.rmSync(fullPath, { force: true, recursive: true })
    log.info(`Deleted ${fullPath}`)
  } catch (err) {
    log.error(`Failed to delete ${fullPath}`)
    throw err
  }
}

export function copyGlobs(globArray: string[], toPwd: string, cwd = `${process.cwd()}`): string[] {
  // make a copy so that nothing processing will alter the config values
  const globs = globArray.slice()

  log.info(`Copying ${cwd}/[${globs.join(', ')}] to ${toPwd}...`)
  // log.dump(`this config: `, this.config)
  const dirs: { [key: string]: string } = {}
  const tally = { dirs: 0, files: 0 }
  const destPaths: string[] = []

  for (const fromFullPath of findAll(globs, cwd)) {
    // grab the path of the file relative to the cwd of the source cwd - allows nesting
    const from = path.relative(cwd, fromFullPath)

    const relPath = path.relative(cwd, from).replace(/^\.\./, '.') // includes a .. for some reason
    const to = path.join(toPwd, relPath)
    destPaths.push(to)

    log.debug('\tcwd:', cwd)
    log.debug('\tfromFullPath:', fromFullPath)
    log.debug('\tfrom:', from)
    log.debug('\trelPath:', relPath)
    log.debug('\tto:', to)

    if (isDir(from)) {
      log.info(`\t${chalk.cyan(to)}`)
      mkdirp(to)
      // this.chmod(from, to)
      dirs[from] = to
      tally.dirs++
    } else {
      log.info(`\t-> ${chalk.cyan(to)}`)
      fs.cpSync(fromFullPath, to)
      // fs.copySync(fromFullPath, to)
      // if (this.config.timestamp) {
      //   syncTimestamp(from, to)
      // }
      // this.chmod(from, to)
      tally.files++
    }
  }

  let msg = ''
  if (tally.dirs) {
    msg += `Created ${chalk.cyan(
      `${tally.dirs.toString()} ${tally.dirs === 1 ? 'directory' : 'directories'}`,
    )}`
  }

  if (tally.files) {
    msg += `${tally.dirs ? ', copied' : 'Copied'} ${chalk.cyan(tally.files.toString())} ${
      tally.files === 1 ? 'file' : 'files'
    }`
  }

  log.info(msg)
  return destPaths
}

export function findOne(globs: string[] | string, cwd = `${process.cwd()}`): string {
  const globArray = Array.isArray(globs) ? globs : [globs]
  const results = findAll(globArray, cwd)
  // find the closest
  results.sort((a: string, b: string) => b.length - a.length)
  if (results.length < 1) {
    throw new Error(`Failed to find one file result for ${globArray.join(', ')} in ${cwd}`)
  }
  return results[0]
}

export function findAll(globs: string[] | string, cwd = `${process.cwd()}`): string[] {
  const globArray = Array.isArray(globs) ? globs : [globs]
  const options = { cwd, realpath: true }

  return globAll.sync(globArray, options) as string[]
}

export function findup(glob: string, cwd = `${process.cwd()}`, fullPath = true) {
  const f = findupSync(glob, { cwd }) as string | null
  // if(this.config.debug) {
  //   this.debug(`findup-sync(${glob}, ${this.dump(options)}): ${this.dump(f)}`)
  // }
  if (f && fullPath) {
    return path.resolve(f)
  } else {
    return f
  }
}

export function firstAvailable(...sources: string[]) {
  for (const source of sources) {
    if (exists(source)) {
      return source
    }
  }
  throw new Error(`None of the following paths exist: ${String(sources)}`)
}

export function mkdirp(filepath: string) {
  fs.mkdirSync(filepath, { recursive: true })
  // fs.mkdirsSync(filepath)
}

export function writeFile(
  filePath: PathOrFileDescriptor,
  data: string | NodeJS.ArrayBufferView,
  options?: WriteFileOptions,
) {
  fs.writeFileSync(filePath, data, options)
}

export function writeJsonFile(filePath: string, o: object) {
  const data = JSON.stringify(o, null, 2)
  writeFile(filePath, data)
}

export function readJsonFile(filePath: string): object {
  return JSON.parse(stripJsonComments(fs.readFileSync(filePath, 'utf8'))) as object
}

export function readYamlFile(filePath: string): object {
  return yaml.load(fs.readFileSync(filePath, 'utf8')) as object
}

export function exists(...args: string[]) {
  const filepath = path.join(...args)
  let result: boolean

  try {
    fs.statSync(filepath)
    result = true
  } catch (_error) {
    result = false
  }

  // log.debug(`exists(${filepath})? ${result}`)
  return result
}

export function isDir(...args: string[]) {
  const filepath = path.join(...args)
  return exists(filepath) && fs.statSync(filepath).isDirectory()
}

export function isSymlink(...args: string[]) {
  const filepath = path.join(...args)
  return exists(filepath) && fs.lstatSync(filepath).isSymbolicLink()
}

export function resolveCwd(base: string, cwd: string): string {
  if (!path.isAbsolute(cwd)) {
    return path.join(base, cwd)
  } else {
    return cwd
  }
}
