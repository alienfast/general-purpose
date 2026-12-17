/**
 * Options for a `findBy*` or `waitFor` that waits on what a 300ms-debounced search input produces. On a healthy run the debounce dominates the wait, so the
 * budget is margin for a main-thread stall on a loaded runner: a stall holds back whichever of the debounce timer, the mocked response and the render falls due
 * inside it, and findBy's 1s default left too little room for one.
 */
export const DEBOUNCED_SEARCH_WAIT = { timeout: 3_000 }
