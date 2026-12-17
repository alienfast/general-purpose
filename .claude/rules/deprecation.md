---
paths:
  - "packages/ui/**/*.tsx"
  - "packages/form/**/*.tsx"
---

# Deprecation

Fix a deprecated API on touch: when you edit a file that uses one, replace it in the same change. A deprecation too large to fix in place gets an issue and a
one-line pointer at the site, never a silent leave-behind.

## MUI deprecations this library meets (v9)

| Deprecated | Replacement | Notes |
| --- | --- | --- |
| `ListItemSecondaryAction` | `secondaryAction` prop on `ListItem` | Still exported in v9. Linted (`no-list-item-secondary-action`). |
| `*Props` (`InputProps`, ...) | `slotProps.*` (`InputProps` becomes `slotProps.input`) | Not linted: the names are too generic for a non-type-aware match. |
| `components` / `componentsProps` | `slots` / `slotProps` | Not linted, same false-positive risk. |
| `BackdropProps` / `TransitionProps` | `slotProps.backdrop` / `slotProps.transition` | Absent from v9, so passing them is a compile error. |
