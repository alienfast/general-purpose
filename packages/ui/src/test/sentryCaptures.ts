/**
 * Story-facing reset of the Sentry capture dedupe window. A story asserting on a capture would otherwise be silenced by an earlier story's capture under
 * the same `operationName:error` key for 5 s.
 */
export { resetMutationErrorDedupe } from '../apollo/sentryErrorDedupe.ts'
