import { type DependencyList, useEffect } from 'react'

/**
 * Trailing-edge debounce keyed on React dependency changes: runs `fn`
 * `waitTime` ms after `deps` last changed, cancelling earlier pending calls
 * if deps change again before the timeout.
 *
 * Use for: debounced search input, auto-save, deferring side effects until
 * a settled value.
 *
 * Not for: coalescing high-frequency DOM events (pointerdown, scroll,
 * resize). Those don't go through React state, and trailing-edge debounce
 * delays the call until interaction stops — usually the wrong shape.
 * Use a `requestAnimationFrame` gate inside the event handler instead.
 */
export function useDebounceEffect(fn: () => void, waitTime: number, deps: DependencyList) {
  useEffect(() => {
    const t = setTimeout(() => {
      fn.apply(undefined, deps as any)
    }, waitTime)

    return () => {
      clearTimeout(t)
    }
    // biome-ignore lint/correctness/useExhaustiveDependencies: custom hook
  }, deps)
}
