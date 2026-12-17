import { Logger } from '@alienfast/logger'
import { type FieldSchema, reach, Validators } from '@alienfast/validation/base'
import type { FieldValidator } from 'final-form'
import { getIn } from 'final-form'
import { useContext, useMemo } from 'react'
import { useFormState } from 'react-final-form'

import { FormContext } from './FormContext.ts'

const log = Logger.get('useValidator')

export interface UseValidatorResult<FieldValue> {
  /**
   * Whether the field's schema can report an error at all (`Validators.canFieldFail`). Resolved against the live values exactly as
   * `required` is, so a conditional rule counts only while it applies. The tick box, the switch and the group show a message only when this
   * is true, and of the three only the group holds a blank line for it; every other control holds the line regardless.
   */
  canFail: boolean
  /**
   * Live for a conditional field: a `.when()` rule can make a field required only for some sibling values, so this
   * is resolved against the current values rather than read off the static schema — `describe()` on an unresolved
   * conditional reports `optional: true`, which is why such a field painted no asterisk however the condition stood.
   */
  required: boolean
  validate?: FieldValidator<FieldValue>
}

/**
 * `useValidator`'s own plumbing, consumed by `pickUseFieldConfig` and `useControl`. Deliberately NOT on
 * `UseControlResult`, which `UseControlResult` extends: both members below are optional, so a control result
 * omitting them type-checks silently and anything destructuring them off `useControl` reads `undefined`.
 */
export interface UseValidatorInternals<FieldValue> extends UseValidatorResult<FieldValue> {
  /**
   * The sibling fields that declared a dependency on THIS one, so react-final-form re-validates them when this
   * field changes. Without it a cross-field rule never runs at all: `pickUseFieldConfig` defaults `validateFields`
   * to `[]`, which tells final-form to validate this field alone — so a validator that can read its siblings still
   * is never called when one of them changes.
   */
  validateFields?: string[]
  /**
   * A sibling this field's rules read has been touched, so an error on this field is one the user's own edit
   * caused elsewhere — `useControl` surfaces it without waiting for this field to be touched too.
   */
  siblingTouched?: boolean
}

export interface UseValidatorConfig {
  name: string
  schema?: FieldSchema
}

/** Values-subscribing costs a render per keystroke, so only a field with a sibling dependency pays it. */
const NO_SUBSCRIPTION = {} as const
const CROSS_FIELD_SUBSCRIPTION = { touched: true, values: true } as const

const isConditionalSchema = (fieldSchema: FieldSchema | null) =>
  ((fieldSchema as { conditions?: unknown[] } | null)?.conditions?.length ?? 0) > 0

export interface UseLiveRulesConfig {
  fieldSchema: FieldSchema | null
  /**
   * Whether to follow the form's values. react-final-form reads `subscription` once, inside a mount-time effect, so a later flip is
   * ignored: a field derives this from its own schema, which cannot change without the field remounting (a `<Form>` swapping schemas keys
   * its fields), and a caller whose schema can change while it is mounted passes `true` from the start.
   */
  live: boolean
  name: string
}

/**
 * The one resolution of whether a field can fail and whether it is required, shared by `useValidator` and `SelectionGroup`. A `.when()`
 * rule is resolved against the current values: `describe()` on the unresolved schema reports `optional: true` whatever the condition says,
 * which is why a conditional field never painted its asterisk. Subscribing at all is what makes the answer track the condition, and gating
 * it keeps every ordinary field re-rendering exactly as often as it did before.
 */
export function useLiveRules({ fieldSchema, live, name }: UseLiveRulesConfig) {
  const { validateOptions } = useContext(FormContext)
  const { touched, values } = useFormState({
    subscription: live ? CROSS_FIELD_SUBSCRIPTION : NO_SUBSCRIPTION,
  })

  const staticRules = useMemo(
    () => ({
      canFail: fieldSchema ? Validators.canFieldFail(fieldSchema) : false,
      required: fieldSchema ? Validators.isFieldRequired(fieldSchema) : false,
    }),
    [fieldSchema],
  )

  const rules = useMemo(() => {
    if (!fieldSchema || !isConditionalSchema(fieldSchema)) return staticRules
    const [parentPath] = Validators.splitPath(name)
    const parent = parentPath ? getIn(values ?? {}, parentPath) : values
    try {
      // `resolve` runs the schema's conditions against these values; the unresolved schema reports optional
      // regardless of them, which is the whole reason a conditional field never painted its asterisk.
      const resolved = fieldSchema.resolve({
        context: validateOptions.context,
        parent,
        value: getIn(values ?? {}, name),
      } as never) as FieldSchema
      return {
        canFail: Validators.canFieldFail(resolved),
        required: Validators.isFieldRequired(resolved),
      }
    } catch (error) {
      // The fallback is `optional: true` for a conditional field — indistinguishable from a condition that simply
      // does not hold — so a silent catch here reproduces the very defect this resolution exists to fix.
      log.error(`Failed to resolve required-ness for field ${name}:`, error)
      return staticRules
    }
  }, [fieldSchema, name, staticRules, validateOptions, values])

  return { ...rules, touched }
}

/**
 * Add validation to an individual field, either by specifying a {schema} or by
 *  discovering the field's schema from the {FormContext}.
 */
export function useValidator<FieldValue>(
  props: UseValidatorConfig,
): UseValidatorInternals<FieldValue> {
  const { id, schema: objectSchema, t, validateOptions } = useContext(FormContext)
  const { name, schema: fieldSchemaProp } = props

  // on first render create the field validator
  const result = useMemo(() => {
    let validate: FieldValidator<FieldValue> | undefined
    let fieldSchema: FieldSchema | null = null

    // Resolve the fieldSchema, allowing an override directly at the field level
    //  otherwise `reach` into the object schema to find it.
    try {
      if (fieldSchemaProp) {
        fieldSchema = fieldSchemaProp
      } else if (objectSchema) {
        fieldSchema = reach(objectSchema, name) as FieldSchema
      }
    } catch (error) {
      if ((error as any).message.includes('obj.resolve is not a function')) {
        log.error(
          `Failed to resolve schema for field ${name}.  ` +
            `You probably passed in one of our helpers like 'string' instead of 'string()'`,
        )
      } else {
        log.error(`Failed to resolve schema for field ${name}.`)
      }
      throw error
    }

    if (fieldSchema) {
      // force a fieldName on this fieldSchema so it con be easily inspected by validators

      ;(fieldSchema as any).fieldName = name // lets custom validators read the field's name

      log.debug('creating validator for id:', id, 'name:', name, 'using:', fieldSchema)
      validate = Validators.createFieldValidator<FieldValue>(
        fieldSchema,
        id,
        name,
        t,
        validateOptions,
      )
    }

    return {
      // Only a `.when()` can make required-ness vary, so only a conditional schema needs the live values. A
      // `.dependsOn()` declaration feeds the memo signature and `validateFields` and never changes this answer —
      // gating on it too would subscribe every such field to a value it cannot use.
      dependencyKeys: fieldSchema ? Validators.resolveDependencyKeys(fieldSchema) : [],
      fieldSchema,
      hasConditions: isConditionalSchema(fieldSchema),
      validate,
    }
  }, [fieldSchemaProp, id, name, objectSchema, t, validateOptions])

  // Inverted from each sibling's own declaration: a field cannot know who reads it, so its CONTAINER is scanned for
  // the fields naming it. The container, not the root — a nested or array-element field's siblings live beside it
  // (`rows[0].amount` reads `rows[0]._needsAmount`), and a root-only scan finds none of them, which left every
  // cross-field rule inside an `array().of(object())` still never running. Names are re-qualified with the parent
  // path because final-form's `validateFields` addresses fields by their full path.
  const validateFields = useMemo(() => {
    if (!objectSchema) return undefined
    // Two different splits, deliberately. `splitPath` normalizes through property-expr (`rows.0.x` and `rows[0].x`
    // both become `rows[0]`), which is what `reach` wants. final-form, though, keys `state.fields` by the LITERAL
    // name a field registered under, so a dependent re-qualified in the normalized notation is simply never found
    // — and array rows are commonly registered as `rows.0.from`. Re-qualify with the caller's own notation instead.
    const [schemaParentPath] = Validators.splitPath(name)
    const lastDot = name.lastIndexOf('.')
    const literalParentPath = lastDot >= 0 ? name.slice(0, lastDot) : ''
    const key = lastDot >= 0 ? name.slice(lastDot + 1) : name
    let container: unknown = objectSchema
    if (schemaParentPath) {
      try {
        container = reach(objectSchema, schemaParentPath)
      } catch {
        return undefined
      }
    }
    const fields = (container as { fields?: Record<string, FieldSchema> } | null)?.fields
    if (!fields) return undefined
    return Object.keys(fields)
      .filter((k) => k !== key && Validators.resolveDependencyKeys(fields[k]).includes(key))
      .map((k) => (literalParentPath ? `${literalParentPath}.${k}` : k))
  }, [name, objectSchema])

  const isCrossField = result.hasConditions || result.dependencyKeys.length > 0
  const { canFail, required, touched } = useLiveRules({
    fieldSchema: result.fieldSchema,
    live: isCrossField,
    name,
  })

  /**
   * Whether a sibling this field's rules read has been touched.
   *
   * A cross-field error is produced by editing a DIFFERENT field, so the field carrying it is routinely untouched
   * and `useControl` — which gates display on `meta.touched` — renders nothing while `<Submit>` greys out. Keyed on
   * the sibling rather than shown unconditionally: an untouched required field would otherwise announce itself the
   * moment a form opened, which is the reason the touched gate exists at all.
   */
  const siblingTouched = useMemo(() => {
    if (!isCrossField || !touched) return false
    const lastDot = name.lastIndexOf('.')
    const parentPath = lastDot >= 0 ? name.slice(0, lastDot) : ''
    return result.dependencyKeys.some(
      (key) => touched[parentPath ? `${parentPath}.${key}` : key] === true,
    )
  }, [isCrossField, name, result.dependencyKeys, touched])

  return useMemo(
    () => ({ canFail, required, siblingTouched, validate: result.validate, validateFields }),
    [canFail, required, siblingTouched, result.validate, validateFields],
  )
}
