/** Suppression window in milliseconds. Within this window, a duplicate
 * `operationName:error` key will be suppressed so rapid retries of the same
 * failing mutation emit at most one Sentry event per window. */
const DEDUPE_WINDOW_MS = 5_000

/** Module-level map from dedupe key to the timestamp of the most recent
 * *captured* (not suppressed) event. Persists for the lifetime of the module. */
const lastCaptureAt = new Map<string, number>()

/**
 * Returns `true` when a Sentry capture should proceed for `key`, `false` when
 * it should be suppressed as a duplicate within the current window.
 *
 * Contract:
 * - First call for a key → `true` (captures and records the timestamp).
 * - Subsequent calls within `DEDUPE_WINDOW_MS` of the recorded timestamp → `false`
 *   (suppressed; the recorded timestamp is NOT refreshed, so a sustained retry storm
 *   still emits one event every `DEDUPE_WINDOW_MS` rather than never).
 * - Call after `DEDUPE_WINDOW_MS` has elapsed → `true` (window expired; captures again).
 *
 * @param key    Dedupe key, typically `"${operationName}:${error}"`. The uniqueness
 *               guarantee is only as strong as the operationName component — callers
 *               must not pass an ambiguous or sentinel name (e.g. `"unknown operation"`).
 * @param now    Current timestamp (ms since epoch). Injectable for deterministic tests;
 *               defaults to `Date.now()`.
 */
export function shouldCaptureMutationError(key: string, now: number = Date.now()): boolean {
  const last = lastCaptureAt.get(key)
  if (last !== undefined && now - last < DEDUPE_WINDOW_MS) {
    // Within the window — suppress without refreshing the timestamp.
    return false
  }

  // Outside window (or first call): record capture time and prune stale entries.
  lastCaptureAt.set(key, now)
  for (const [k, t] of lastCaptureAt) {
    if (now - t >= DEDUPE_WINDOW_MS) lastCaptureAt.delete(k)
  }
  return true
}

/**
 * Clears all dedupe state. **Test-only** — call in `beforeEach` to prevent
 * module-level state from leaking between test cases. Reached from tests directly and from stories through `@alienfast/ui/test/sentryCaptures`.
 */
export function resetMutationErrorDedupe(): void {
  lastCaptureAt.clear()
}
