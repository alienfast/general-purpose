---
paths:
  - "packages/validation/**"
  - "packages/form/**"
---

# Validation

`@alienfast/validation` is the yup layer: the schema is the single source of truth for what a field accepts, and `@alienfast/form` runs it per field.

## Rules

- Put the rule in the schema, not in the control and not in a submit handler. A control derives its required marker and error text from the schema.
- `trim()` is a transform, so it runs before the tests; a test sees the trimmed value and a whitespace-only string fails `required`.
- A custom `.test()` that reads `this.parent` declares its siblings with `.dependsOn(...)` (`dependsOn.ts`). `.when()` records its siblings itself. Without
  the declaration the field stays memoized on its own value and a sibling edit never re-triggers it.
- A validator that skips re-checking a value the form was loaded with goes through `initialValueTest`; the short-circuit holds only while the siblings the
  predicate names are unchanged since load.
- Asynchronous predicates (`uniqueOrSelf`) return a promise only from the predicate; the guards stay synchronous so a sync field never becomes async.
- Messages are locale keys resolved through `base/locale.ts`, never literal strings.

## Tests

- Prove a validation rule by the field's rendered message, not by the schema alone: the schema can pass while the message key is missing.
- `canFieldFail` pins which fields can fail under which siblings; extend it when a field gains a sibling dependency.
