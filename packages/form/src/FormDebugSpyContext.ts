import { type ComponentType, createContext } from 'react'

/**
 * A component every `Form` renders inside itself, for debugging. A host's Storybook preview provides `StorybookFormSpy` here. `Form` must not import that module,
 * even lazily: a bundler resolves the import in every app, and a production build fails where the optional `@alienfast/storybook-addon-form` is not installed.
 */
export const FormDebugSpyContext = createContext<ComponentType<{ id?: string }> | null>(null)
