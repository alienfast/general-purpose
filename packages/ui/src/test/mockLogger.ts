// A silent `@alienfast/logger`, for `vi.mock('@alienfast/logger', () => import(...))`.
import { type Mock, vi } from 'vitest'

export const Logger = {
  get: (): Record<'debug' | 'error' | 'info' | 'warn', Mock> => ({
    debug: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  }),
}
