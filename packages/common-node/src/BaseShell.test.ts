import { describe, expect, it } from 'vitest'

import { BaseShell, type BaseShellConfig, ShellError } from './BaseShell.ts'

/**
 * Pins the failure contract `exec` and `resultExec` expose to callers that tolerate some failures (Gcr's delete): a
 * non-zero exit must surface as a typed error carrying the exit code and stderr, never as execa's own throw.
 */

const shell = new BaseShell<BaseShellConfig>()
const failing = ['-c', 'echo boom >&2; exit 3']

function thrownBy(fn: () => unknown): unknown {
  try {
    fn()
  } catch (error) {
    return error
  }
  throw new Error('expected the call to throw')
}

describe('BaseShell', () => {
  it('exec returns trimmed stdout', () => {
    expect(shell.exec('sh', ['-c', 'echo " ok "'], false)).toBe('ok')
  })

  it('exec falls back to stderr when stdout is empty', () => {
    expect(shell.exec('sh', ['-c', 'echo note >&2'], false)).toBe('note')
  })

  it('exec throws a ShellError carrying the exit code and stderr', () => {
    const error = thrownBy(() => shell.exec('sh', failing, false))
    expect(error).toBeInstanceOf(ShellError)
    if (!(error instanceof ShellError)) {
      throw error
    }
    expect(error.exitCode).toBe(3)
    expect(error.stderr).toBe('boom')
    expect(error.message).toContain('exit code 3')
  })

  it('exec with reject false returns the output of a failed command', () => {
    expect(shell.exec('sh', failing, false, { reject: false })).toBe('boom')
  })

  it('resultExec returns a failed result instead of throwing', () => {
    const result = shell.resultExec('sh', failing, false)
    expect(shell.isSuccessful(result)).toBe(false)
    expect(result.exitCode).toBe(3)
    expect(result.stderr).toBe('boom')
  })

  it('codeExec reports the exit code', () => {
    expect(shell.codeExec('sh', failing, false)).toBe(3)
    expect(shell.codeExec('sh', ['-c', 'exit 0'], false)).toBe(0)
  })
})
