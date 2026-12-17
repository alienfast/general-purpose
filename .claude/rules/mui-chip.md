---
paths:
  - "packages/ui/**/*.tsx"
---

# MUI chip

- `sx` on a `Chip` is for color only (`background`, `color`, border color); use the `size` prop for size.
- Use the `color` prop for palette colors; reach for `sx` only for a computed or contrast-corrected color.
- A computed-color assertion in a story reads `.MuiChip-root`, not the label ([storybook.md](storybook.md)).
