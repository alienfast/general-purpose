---
paths:
  - "packages/ui/src/createTheme.ts"
  - "packages/ui/src/themeTokens.ts"
  - "packages/ui/src/typo/**"
---

# MUI theming

Constants the components share live in `packages/ui/src/themeTokens.ts`; `createTheme.ts` merges a host's options over the library defaults.

## Rules

- A value stock MUI already has a theme key for is read from that key, never restated as a constant: the corner radius is `borderRadius: 1` in `sx`, which
  resolves `shape.borderRadius`.
- Prefer the `variants` array (`props` + `style`, the style an object or a `({ theme }) =>` callback) over an `ownerState` callback in `styleOverrides`. The
  callback is not deprecated; the array is declarative and keeps each case separate.
- MUI 9 buttons are styled through CSS variables (`--variant-containedBg`, `--variant-outlinedBorder`, ...); override those per color instead of the
  properties they feed.
- `inherit` has no palette entry; give it its own variant with explicit light and dark steps.
- Read palette values as `(theme.vars || theme).palette...` so the same code serves CSS-variables and standard mode.
- Generate per-color variants by mapping over the palette keys rather than writing one block per color.
- Variant order matters: later variants win, so put the general case before the specific one.
- Give a bordered variant a transparent border in its base state so selecting it does not shift the layout.
- A custom palette slot declares its own `contrastText`; do not assume MUI derives one for slots beyond the standard intents.
- Wrap hover styles in the `@media (hover: hover)` query so touch devices do not stick in the hover state.
