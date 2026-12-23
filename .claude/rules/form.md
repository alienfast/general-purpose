---
paths:
  - "packages/form/**"
  - "packages/ui/**/*.tsx"
  - "packages/validation/**"
---

# Forms

Every input surface is `@alienfast/form` (final-form + yup + MUI). Hand-rolled inputs bypass schema validation, helper-text layout, pristine tracking and
the locale lookup.

## Validation lives in the yup schema

- All validation is the schema. There is no `required` prop on a control: the schema decides, and the control derives its required marker from it.
- When the set of fields differs between modes, branch the schema; do not render a field the schema says nothing about.
- A `.test()` that reads `this.parent` must declare the siblings with `.dependsOn(...)`; its closure is not introspectable, so without the declaration a
  sibling edit never re-runs it. `.when()` records its siblings itself. See [validation.md](validation.md).
- A checkbox list binds registered fields (one per option), never a `setValue` mutator. The mutator changes the value without registering the field, so
  validation, touched and dirty state never see the change.

## Text comes from the field name

- Never pass `label`, `hint` or `placeholder`. A field derives them from its `name` against the `t` handed to `<Form t>`: key the locale by field name
  (`title: Title`, or `title: { label, hint }` when it needs a hint). A literal prop duplicates what the field already knows and drifts when the field is
  renamed. A genuinely dynamic label is the one deviation, and it takes a justified `biome-ignore`.
- Always pass `t` to `<Form>`. Without it the form falls back to the `common` namespace, which has no entry for your field names.
- Reuse `<Cancel>` and `<Submit>`. `<Submit>` disables itself while pristine; do not add `ignorePristine` reflexively, only where a pristine form is a valid
  thing to submit.
- Name the pressed submit button from its own click when a form has several, never from shared state.

## Form-level errors

Register a form-level error with the computed key from final-form: `{ [FORM_ERROR]: message }`. A literal `FORM_ERROR` key registers an error for a field
named `FORM_ERROR`, which nothing renders. Show it with `DialogContentError` / `CardContentError` ([mui-error.md](mui-error.md)).

## Pristine and models

- The initial model is the pristine baseline. Memoize a default model (`useMemo`); a new object per render reinitializes the form and discards edits.
- A falsy model value (`''`) is replaced by a truthy schema `.default()` under `nonNullMerger`: initial and current both hold the default, so the form opens
  without the value the caller passed. Read a pristine surprise as a model/schema mismatch, not as a reason to set `ignorePristine`.
- Browser autofill on standard `autoComplete` tokens writes a value the user did not type; use `autoComplete="off"` on a dialog describing someone else's data.
- After a successful submit or a cancel-edit call `form.restart()`. In final-form 5 `reset()` re-initializes values but no longer clears each field's
  `touched`/`visited`, and error display is gated on `touched`, so a required field emptied by the reset shows its error immediately.

## Controls

- Use `SelectionGroup` / `RadioGroup` for grouped choices; the `no-mui-form-group` lint rule rejects a raw `<FormGroup>` / `<FormLabel>`. The exempt
  locations are the selection implementation and `AttachmentsField`, whose labelled group wraps a dropzone.
- `collapseHelperText` on a control reclaims the helper-text line when a form wants a denser layout.
- Tests fill fields with `fireEvent.change`; per-key typing is only for behavior that depends on keystrokes ([storybook.md](storybook.md)).
