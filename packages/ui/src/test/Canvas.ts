import type { queries, within } from 'storybook/test'

// A bare ReturnType<typeof within> leaves BoundFunctions' query generic uninstantiated, so every query result
// silently widens to `any` (surfacing as TS2347 only when a caller applies a type argument). Instantiating with
// `typeof queries` restores the typed overloads. Annotating shared helpers is required regardless — the inferred
// type names @testing-library/dom types the annotating file never imports (TS2883).
export type Canvas = ReturnType<typeof within<typeof queries>>
