---
paths:
  - "packages/ui/**/*.tsx"
  - "packages/form/**/*.tsx"
---

# MUI `sx`

`sx` is the last resort, after a component prop and a component variant. The conventions keep it theme-bound.

## Rules

- Spacing keys take plain numbers (`pl: 5`, not `pl: theme.spacing(5)`); they are multiplied by the theme spacing. Use `px`/`py` for multi-value spacing
  (`no-theme-fn-in-sx`).
- Palette values use the string shorthand (`color: 'primary.dark'`, not `theme.palette.primary.dark`; also `no-theme-fn-in-sx`), never a color literal such
  as `#fff` or `rgb(...)` (`no-sx-color-literal`). If no token fits, add the color to the theme palette. The shorthand is not valid for `background` or
  `textDecorationColor`; use a theme callback there.
- Style with `sx`, not Emotion's `css` prop or `css()` helper.
- Remove cruft: a `fullWidth` the component already applies, `m: 0`, `minWidth: 0` that changes nothing.
- Extend a component's `sx` through `sxx` from `@alienfast/ui/ExtendMui` so the caller's `sx` merges instead of replacing.
