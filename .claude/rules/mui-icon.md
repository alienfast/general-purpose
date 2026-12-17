---
paths:
  - "packages/ui/**/*.tsx"
  - "packages/form/**/*.tsx"
---

# MUI icons and icon buttons

## Icons

- Use the Outlined variant by default.
- `fontSize` is one of `small`, `medium`, `large` or `inherit` (`no-icon-sx-fontsize`); never a pixel size in `sx`.
- A palette `*.main` color uses the `color` prop (`color="primary"`), not `sx` (`no-icon-sx-color`).
- No `flexShrink` on an icon (`no-icon-flexshrink`); fix the container's layout instead.
- `sx` on an icon is the last resort.

## Icon buttons

- Use the generated variants: `@alienfast/ui/icon-button` (`AddIconButton`, `EditIconButton`, ...) and `@alienfast/ui/icon-action-button` (the labelled-action
  family), not a raw `IconButton` wrapping an icon (`prefer-ui-icon-button`).
- `id` is required: it is the stable handle tests use. `tooltip` is mirrored to `aria-label`, so the accessible name and the visible hint cannot drift.
  `CloseDialogButton` is the one exception; its label comes from its own namespace.
- A new action button is a new `createIconButton` / `createIconActionButton` variant, built once at module scope.

## Tooltips

- An interactive child that carries its own `aria-label` (an `IconButton`, a `Fab`, a deletable `Chip`) takes `describeChild`: the tooltip spreads the
  child's props last, so the child's label wins and the title would otherwise reach the accessibility tree nowhere. `describeChild` makes it a description.
