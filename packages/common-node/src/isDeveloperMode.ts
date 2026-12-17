import { isOsx } from './isOsx.ts'
import { resolveEnv } from './resolveEnv.ts'

export const isDeveloperMode = () => isOsx() || resolveEnv() === 'development'
