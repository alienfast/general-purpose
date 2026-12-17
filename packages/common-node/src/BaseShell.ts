import * as process from 'node:process'

import { type Log, Logger, toLevel } from '@alienfast/logger'
import { execaSync, type SyncOptions, type SyncResult } from 'execa'
import { merge } from 'lodash-es'

import * as File from './File.ts'

export interface BaseShellConfig {
  debug: boolean
  sensitive?: { [key: string]: string } | undefined | null
  source: string
}

/**
 * Thrown by `exec` for a failed command, carrying what a caller needs to decide whether that particular failure is tolerable.
 */
export class ShellError extends Error {
  readonly exitCode: number | undefined
  readonly stderr: string

  constructor(message: string, exitCode: number | undefined, stderr: string) {
    super(message)
    this.name = 'ShellError'
    this.exitCode = exitCode
    this.stderr = stderr
  }
}

export class BaseShell<C extends BaseShellConfig> {
  public config: C
  public log: Log

  /**
   * @param config - customized overrides
   */
  constructor(options: Partial<C> = {}) {
    const config: C = merge({ debug: false, source: `${process.cwd()}` }, options) as C

    this.log = Logger.get(this.constructor.name, toLevel(config.debug))

    // get a fully resolved source based on the process cwd (if not an absolute path)
    config.source = File.resolveCwd(`${process.cwd()}`, config.source)

    this.config = config as C
  }

  public codeExec(
    command: string,
    args: readonly string[],
    logResult = true,
    options: SyncOptions = {},
  ): number {
    return this.resultExec(command, args, logResult, options).exitCode ?? -1
  }

  public booleanExec(command: string, args: readonly string[]): boolean {
    return this.codeExec(command, args, false) === 0
  }

  /**
   * Runs the command and returns its output, throwing a `ShellError` when it fails (unless `options.reject` is `false`).
   * @param logResult - log the output at info rather than debug
   */
  public exec(
    command: string,
    args: readonly string[],
    logResult = true,
    options: SyncOptions = {},
  ): string {
    const shellResult = this.resultExec(command, args, logResult, options)
    if (options.reject === false || this.isSuccessful(shellResult)) {
      return this.outputOf(shellResult)
    }
    throw this.failure(shellResult)
  }

  /**
   * Runs the command and hands back execa's result unjudged, for a caller that tolerates some failures (`isSuccessful`,
   * `failure`). Never throws on a non-zero exit, so the caller decides what gets logged as an error.
   */
  public resultExec(
    command: string,
    args: readonly string[],
    logResult = true,
    options: SyncOptions = {},
  ): SyncResult {
    const shellResult = this._execSync(command, args, { ...options, reject: false })
    this.logShellOutput(shellResult, logResult)
    return shellResult
  }

  public isSuccessful(shellResult: SyncResult): boolean {
    return shellResult.exitCode === 0
  }

  /**
   * Logs a failed result and builds the error `exec` throws for it.
   */
  public failure(shellResult: SyncResult): ShellError {
    const stderr = this.text(shellResult.stderr)
    const message =
      shellResult.shortMessage ??
      `Command failed with exit code ${shellResult.exitCode}: ${shellResult.escapedCommand}`
    this.log.error(stderr === '' ? message : `${message}\n${stderr}`)
    return new ShellError(message, shellResult.exitCode, stderr)
  }

  public stringifyCommand(command: string, args: readonly string[]): string {
    return `${command} ${args.join(' ')}`
  }

  private _execSync(
    command: string,
    args: readonly string[],
    options: SyncOptions = {},
  ): SyncResult {
    const finalOptions = { cwd: this.config.source, ...options }
    this.log.debug(
      `Executing \`${this.stringifyCommand(command, args)}\` with cwd: ${finalOptions.cwd}`,
    )
    const shellResult = execaSync(command, args, finalOptions)
    return shellResult as SyncResult // non async return
  }

  // Sometimes useful messages from git are on stderr even when the command succeeded with exit code 0.
  private outputOf(shellResult: SyncResult): string {
    const stdout = this.text(shellResult.stdout)
    return stdout === '' ? this.text(shellResult.stderr) : stdout
  }

  private text(stream: SyncResult['stdout']): string {
    return typeof stream === 'string' ? stream.trim() : ''
  }

  private logShellOutput(shellResult: SyncResult, logResult: boolean): void {
    this.log.debug(`[exit code] ${shellResult.exitCode}`)
    const output = this.outputOf(shellResult)
    if (output === '') {
      return
    }
    if (logResult) {
      this.log.info(output)
    } else {
      this.log.debug(`[output] \n${output}`)
    }
  }
}
