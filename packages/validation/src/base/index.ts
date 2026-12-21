import './locale.ts'
// Makes `.dependsOn()` available to every consumer of this entry point; uniqueOrSelf imports it directly for its own use.
import '../dependsOn.ts'
// Import custom validators to apply their yup augmentations
import '../bareDomain.ts'
import '../email.ts'
import '../localPhone.ts'
import '../uniqueOrSelf.ts'
import '../url.ts'

import type { ValidateOptions } from 'yup'

// Explicitly re-export ValidateOptions for external use
export type { ValidateOptions }

// Augment with this our context additions
declare module 'yup' {
  // this won't get exposed, but we want to use it anyway, at least for `parent`
  interface InternalOptions<TContext = object> extends ValidateOptions<TContext> {
    parent?: any
    path?: string
  }
}

export * from './Validators.ts'
export * from './validatorOptionsMerge.ts'

// Re-export everything from yup.js
export * from './yup.ts'
