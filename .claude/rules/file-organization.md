---
paths:
  - "packages/**/*.ts"
  - "packages/**/*.tsx"
---

# File organization

- Directories are kebab-case (`icon-button/`, `auto-complete/`).
- A file is named after its primary export: `Foo.tsx` exports `Foo`, a hook file is `useFoo.ts`, a non-component module is camelCase (`filterByText.tsx`).
- A directory exists at three or more related files; below that, keep them in the parent. No `components/` bucket: organize by concept.
- A directory whose whole purpose is one named module tracks that module's name.
- Provider and context files are named after the component or context (`FormContext.ts`, `DialogOpenContext.ts`); a utility module where the hook is one of
  several sibling APIs is named after the concept.
- Strip prefixes the path already carries: `list/ItemActionButtons.tsx`, not `list/ListItemActionButtons.tsx`.
- Stories, tests and mocks live beside the code they cover ([storybook.md](storybook.md)); `Foo.stories.shared.tsx` carries scaffolding for a story pair.
- No barrels: a package has no `index.ts` re-exporting its modules. A module is public only when its subpath is in the package's `exports`
  (`CLAUDE.md`). A directory `index.ts(x)` is allowed only where it is the module (`typo/index.tsx`, `card/index.tsx`).
