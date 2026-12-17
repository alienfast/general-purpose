---
paths:
  - "packages/ui/src/list/**"
  - "packages/ui/**/*.tsx"
---

# MUI lists

Row-shaped lists come from `@alienfast/ui/list/*`.

## Rules

- Labels and details are `ListItemText`; the secondary-action slot is the `secondaryAction` prop, never the deprecated `ListItemSecondaryAction`
  (`no-list-item-secondary-action`, [deprecation.md](deprecation.md)).
- A row with actions is a `ListItem`, not a `ListItemButton`, so the actions are never nested inside another interactive element.
- Prefer `ListItemText` over hand-built label and detail stacks (`prefer-list-item-text`).
- `ItemActionButtons` is always rendered unconditionally (`no-conditional-action-buttons`). Gating the element collapses the trailing column on actionless
  rows and misaligns the rest of the row. Put the condition inside `buckets`; an empty `buckets` renders a spacer that holds the column. Use it rather than
  a bare `ActionButtons` (`prefer-item-action-buttons`); a genuine non-`Item` placement takes a justified `biome-ignore`.
- `corner` moves the actions to the row's top-right at and below a breakpoint; it is the one prop that reaches into sibling cells.
- The header row (`ListHeader`) of a table-like list carries a spacer per action bucket so the columns line up.
- Secondary actions beyond the row's primary one go in `OverflowMenu`.
