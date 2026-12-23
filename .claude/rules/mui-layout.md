---
paths:
  - "packages/ui/**/*.tsx"
  - "packages/form/**/*.tsx"
---

# MUI layout

Layout goes through `@alienfast/ui/Layout` (`Container`, `Item`) and `Stack`; the lint rules below enforce most of it.

## Rules

- `Container` / `Item` replace MUI `Grid`. `Grid` is import-banned (only the `GridSize` type is allowed); `Layout.tsx`, with the `ContainerGrid.tsx` it renders, is
  the one implementation boundary.
  `no-faux-grid-item` rejects a `Box` pretending to be a grid item.
- In MUI v9 `alignItems` / `justifyContent` are not props on `Container`; put them in `sx`.
- A column `Container` is a `Stack` (`no-column-container`).
- `Box` is for styling, not layout: a propless `Box` is an unstyled `div`: use a fragment, or a `Stack` when it groups children inside a flex parent
  (`no-propless-box`), and `<Box component="span">` is `Span` (`no-box-component-span`, [mui-typo.md](mui-typo.md)). Reach for `Box` only when you need a
  styled wrapper no layout component gives you.
- A `Box` with `display: 'flex'` is a `Stack` (direction row or column) or `Container`/`Item` (`no-box-for-layout`).
- Avoid `Table` for layout; use `Container`/`Item` and a header row aligned to the item sizes ([mui-list.md](mui-list.md)).
- Never `noWrap` flowing text (`no-nowrap-flowing-text`): it truncates prose without an affordance to read it. Truncate identifiers and labels, not sentences.
- A fixed `minWidth` is a layout bug waiting for a narrow viewport (`no-fixed-min-width`); the style guide is the only exempt location.

## Responsive principles

- A component owns its own layout: it adapts to the width its parent gives it, not to a breakpoint the page passes in.
- No hard-coded dimensions; prefer spacing over margins, and as few constraint props as the design needs. `Container` takes the theme's
  `MuiGrid.defaultProps.spacing`, falling back to `SPACING = 2.5` from `Layout.tsx`.
- Reflow a table-like row to a stacked one rather than hiding columns.
