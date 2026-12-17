---
paths:
  - "packages/ui/src/dialog/**"
  - "packages/ui/**/*.tsx"
  - "packages/form/**/*.tsx"
---

# MUI dialog

Dialogs come from `@alienfast/ui/dialog/*`.

## Rules

- `minWidth="xs"` is rejected (`no-dialog-minwidth-xs`): it disables the fullScreen-on-mobile behavior, and the type excludes it. Call `useDialogMinWidth`
  from the dialog content, not from the wrapper, so the width registers with the dialog that mounted it.
- Buttons go in `DialogActions`, never in `DialogContent`.
- `DialogContentError` sits between `DialogContent` and `DialogActions` for the form-level error ([mui-error.md](mui-error.md)).
- Content is laid out with `Container`/`Item`/`Stack` ([mui-layout.md](mui-layout.md)).
- `CloseDialogButton` is the close affordance; its tooltip and `aria-label` come from its own namespace.
