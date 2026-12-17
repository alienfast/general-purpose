import { isErrorLike } from '@apollo/client/errors'

/**
 * True for an aborted fetch or Apollo operation (a `DOMException`, or a plain Error named `AbortError` where `DOMException` is missing). Keys on the WebIDL
 * `AbortError` name, which every engine standardizes, unlike the message each engine words differently ("The operation was aborted.", "signal is aborted
 * without reason"), so an engine's rewording cannot let an abort through.
 *
 * A timeout may not be distinguishable here: a link that forwards a caller-supplied `fetchOptions.signal` to its own controller as a bare `controller.abort()`
 * (`apollo-upload-client`'s `UploadHttpLink` does) surfaces an `AbortSignal.timeout(...)` as a reason-less `AbortError`, not a `TimeoutError`.
 */
export const isAbortError = (error: unknown): boolean =>
  isErrorLike(error) && error.name === 'AbortError'
