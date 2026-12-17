import { isOsx } from './isOsx.ts'

export type Env = 'development' | 'production'

/**
 * Try to resolve the expected env automatically based on where it is running.
 * If env is specified, use it instead.
 */
export const resolveEnv = (): Env => {
  // if specified - use it
  if (process.env.NODE_ENV) {
    return process.env.NODE_ENV as Env
  }

  if (isOsx()) {
    return 'development'
  }

  return 'development'
}
