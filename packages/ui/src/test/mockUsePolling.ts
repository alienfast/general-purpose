// A no-op `usePolling`, for `vi.mock('./usePolling.tsx', () => import(...))`, so no poll timer runs under a test.
import { type Mock, vi } from 'vitest'

export const usePolling: Mock = vi.fn()
