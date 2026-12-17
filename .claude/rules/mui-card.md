---
paths:
  - "packages/ui/**/*.tsx"
---

# MUI card

Cards come from `@alienfast/ui/card`.

## Rules

- Children of a `Card` are `CardHeader`, `CardContent`, `CardActions` or `CardMedia`; anything else is wrapped in `CardContent` so the padding stays in one
  place.
- Do not fork padding or radius with `sx` on a card part; change the component if the design changes.
- Buttons go in `CardActions`. Gate the whole `CardActions` on its condition rather than rendering an empty one.
- A form-level error inside a card is `CardContentError` ([mui-error.md](mui-error.md)).
