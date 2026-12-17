// The `@sentry/nextjs` surface the apollo hooks reach, for `vi.mock('@sentry/nextjs', () => import(...))`.
import { type Mock, vi } from 'vitest'

export const addBreadcrumb: Mock = vi.fn()
export const captureException: Mock = vi.fn()
