---
paths:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.mjs"
  - "**/*.grit"
---

# Comments

**Default: none.** Names, types and tests document the WHAT. A comment that could disappear without confusing a future reader should not exist.

Add one when the WHY is non-obvious: a hidden constraint or invariant, a workaround for a specific upstream bug, behavior that would surprise a reader, or a
choice between equally valid alternatives where the rationale matters.

## Rules

- Claims are measured. A comment asserting how something behaves (a platform difference, a version quirk) is trusted without re-checking, so run it on this
  machine first, or write the narrower claim you confirmed.
- Never cite a number that moves with machine state (a count, a timing). Never list the members of a code fact (callers, implementations); name the property
  that makes the set interesting and let a grep produce the membership.
- A comment calling code redundant or defensive licenses deleting it only after you remove it and the tests that cover it stay green.
- A new file gets a brief header docblock above its primary export saying why the file exists: the gap it fills, the alternative rejected, the edge case it
  covers.
- Wrap at about 160 characters.
- Do not write WHAT the code does, provenance ("used by X", "added for Y"), markers for removed code, or paths into scratch directories.
- A `biome-ignore` carries its reason on the same comment.
