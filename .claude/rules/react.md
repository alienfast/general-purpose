---
paths:
  - "packages/ui/**/*.tsx"
  - "packages/form/**/*.tsx"
---

# React

The general React conventions (arrow components, named imports, handler naming, memoization, `<Name>Props` interfaces) are the house defaults; this file
carries only what is specific to this library.

- No default exports (`noDefaultExport` is an error); configs, `.d.ts`, stories' `export default meta` and the few locale/storybook entry points are the
  declared exceptions in `biome.jsonc`.
- A module that uses hooks or browser APIs and may be imported from a Next server component starts with `'use client'`.
- Wrap a MUI component through `ExtendMui` (`@alienfast/ui/ExtendMui`): `ExtendMui<ComponentProps, Removals>` drops `classes` and the props the wrapper takes
  over, and `sxx` merges a caller's `sx` with the wrapper's instead of replacing it.
- Factories that create components per variant (`createIconButton`, `createIconActionButton`) build each variant once at module scope, never during a render.
- Props that a component derives (a label from a `name`, an `aria-label` from a `tooltip`) are not also accepted as props; one source per fact.
