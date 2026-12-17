import { type Env, resolveEnv } from './resolveEnv.ts'

export interface Environments {
  development: string[]
  production: string[]
  test: string[]
}

const emptyEnvironments: Environments = { development: [], production: [], test: [] }

// ordered least specific to most
export function resolveEnvOverrides(
  envOverrides: Environments,
  env: Env = resolveEnv() || 'development',
): string[] {
  const overridden: Environments = { ...emptyEnvironments, ...envOverrides }
  return overridden[env]
}
