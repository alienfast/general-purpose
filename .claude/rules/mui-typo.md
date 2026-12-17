---
paths:
  - "packages/ui/**/*.tsx"
  - "packages/form/**/*.tsx"
---

# MUI typography

Use the narrowed components from `@alienfast/ui/typo`: `H1`-`H6`, `Subtitle1`/`Subtitle2`, `B1`/`B2`, `P`, `Caption`, `Overline`, `Span`, `Strong`
(weight 600), `Em`, `Monospace`. MUI `Typography` is import-banned (`createTypography.tsx` and the style guide are the exempt boundaries).

## Rules

- No `variant` prop on a typo component (`no-typography-variant`); the component name is the variant.
- Emphasis is a component, not an override: `<Strong>` / `<Em>`, never `sx={{ fontWeight: ... }}` or `fontStyle` (`no-typo-style-override`).
- Inline text is `Span`, not `<Box component="span">` (`no-box-component-span`).
- `color` takes a palette name or a `text*` token (`text.secondary`), never a dotted path into the palette (`no-dotted-color-typography`), and never the error
  palette for an error message: use `AlertContent` ([mui-error.md](mui-error.md)) (`no-error-color-typography`).
- Colors in `sx` follow [mui-sx.md](mui-sx.md).
