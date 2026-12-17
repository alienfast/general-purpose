import { fn } from 'storybook/test'

/**
 * Lets a story observe a page's `window.history.replaceState` writes without moving the Storybook page's real URL. `replaceState` records each call as the
 * page made it; `install` swaps it in for the real method and returns the undo, so it fits a story's `beforeEach`. A story that needs Next's sync into
 * `useSearchParams` gives `replaceState` an implementation.
 */
export const createReplaceStateRecorder = () => {
  const replaceState = fn<Window['history']['replaceState']>()

  const install = (): (() => void) => {
    const { history } = window
    const real = history.replaceState
    replaceState.mockReset()
    history.replaceState = replaceState
    return () => {
      history.replaceState = real
      replaceState.mockReset()
    }
  }

  return { install, replaceState }
}
