import type { T } from '@alienfast/common/i18n/T'
import { Logger } from '@alienfast/logger'
import { type FieldState, type FieldValidator, getIn } from 'final-form'
import memoizeOne from 'memoize-one'
import expr from 'property-expr'
import { generate as generateId } from 'shortid'

import { validatorOptionsMerge } from './validatorOptionsMerge.ts'
import type { AnyObject, AnySchema, InternalOptions, ValidateOptions } from './yup.ts'

const log = Logger.get('Validators')

export interface FieldSchema extends AnySchema {
  // fieldName: string // see useValidator.tsx - it adds this field but exposing it causes all kinds of other issues just for a validator usage.
}

export namespace Validators {
  /**
   * Create a validator for an individual field
   */
  export function createFieldValidator<FieldValue>(
    fieldSchema: FieldSchema,
    idArg: string | undefined | null,
    fieldName: string,
    t: T,
    validateOptionsExternal: ValidateOptions<AnyObject> = {},
  ): FieldValidator<FieldValue> {
    const id = idArg || generateId() // generate a uniqueId if not supplied
    const [parentPath] = splitPath(fieldName)

    // cast this as it may be what we receive as a result of yup
    const validateOptions: InternalOptions<AnyObject> = validateOptionsExternal

    // pass in the initialValue and its loaded parent so that validators may return quickly without doing work
    const initialValues = validateOptions.context?.initialValues
    const initialValue = getIn(initialValues, fieldName)
    const initialParent = getIn(initialValues, parentPath)

    // Siblings whose values this field's rules read — `.when()`'s own, plus anything `.dependsOn()` declared.
    const dependencyKeys = resolveDependencyKeys(fieldSchema)

    const baseOptions = validatorOptionsMerge(
      { abortEarly: true, ...validateOptions, path: fieldName },
      { initialParent, initialValue },
    )

    // `parent` must be read per call, never captured here: Form assigns it from a FormSpy that renders after its
    // children, so at the moment a field builds its validator the value is still unset, and capturing it would leave every
    // `.when()` and every cross-field `.test()` silently inert. Carried on a closure rather than as a memoized argument because it is a fresh
    // object on every keystroke and would otherwise defeat the memoization entirely.
    let callOptions: InternalOptions<AnyObject> = baseOptions

    // Cache last execution of exact parameters to prevent the expense of running.
    // The memoizable signature must be as simple as possible, no objects or arrays.
    function memoizableValidate(
      _id: string,
      _fieldName: string,
      _value: FieldValue,
      _initialValue: any,
      _parentPath: string,
      _dependencySignature: string,
    ) {
      return runValidator(
        _id,
        _fieldName,
        _value,
        _initialValue,
        _parentPath,
        // non-shallow memoizable args (the reason we have indirection here)
        fieldSchema,
        callOptions,
        t,
      )
    }

    // remembers last execution with exact parameters
    const memoizedValidate = memoizeOne(memoizableValidate)
    return async (value: FieldValue, allValues?: object, _meta?: FieldState<FieldValue>) => {
      // final-form hands the live values to every call. Fall back to validateOptions.parent for callers that drive
      // a field validator directly (tests, and any non-final-form host) rather than through a form.
      const source = allValues ?? validateOptions.parent
      const parent =
        parentPath && parentPath.length > 0 ? getIn(source || {}, parentPath) : (source as any)
      callOptions = { ...baseOptions, parent }
      return memoizedValidate(
        id,
        fieldName,
        value,
        initialValue,
        parentPath,
        dependencySignature(parent, dependencyKeys),
      )
    }
  }

  export function isFieldRequired(schema: FieldSchema) {
    return !schema.describe().optional // tests.includes('required' as any)
  }

  /**
   * Whether the field's schema declares a rule that can report an error: it is not optional, or it carries `oneOf`/`notOneOf`, or it has a test
   * of its own. Top-level only, so an array's element tests do not count, and neither does the type check every schema runs: a non-nullable
   * field holding `null` fails without counting here.
   */
  export function canFieldFail(schema: FieldSchema): boolean {
    const description = schema.describe()
    // A `lazy()` schema describes none of its rules until it has a value, so it counts as able to fail.
    if (!('oneOf' in description)) return true
    return (
      description.optional === false ||
      description.oneOf.length > 0 ||
      description.notOneOf.length > 0 ||
      description.tests.length > 0
    )
  }

  /** Exported so the form layer splits a field path exactly as this file does, rather than reimplementing it. */
  export function splitPath(path: string): [string, string] {
    const parts: string[] = expr.split(path)
    const tail: string = parts.pop() || ''
    return [expr.join(parts), tail]
  }

  /**
   * `.when()` records its sibling refs in yup's own `deps`; `.dependsOn()` records a custom `.test()`'s in `meta`,
   * since a test's closure cannot be inspected for what it reads.
   *
   * Exported because the read is needed in both directions: this file asks "which siblings must re-trigger
   * me", while useValidator inverts it across the schema to ask "who must I re-trigger", which is what
   * react-final-form's `validateFields` wants.
   */
  export function resolveDependencyKeys(fieldSchema: FieldSchema): string[] {
    const schema = fieldSchema as unknown as {
      deps?: string[]
      spec?: { meta?: { dependsOn?: string[] } }
    }
    const whenDeps = Array.isArray(schema.deps) ? schema.deps : []
    const declared = schema.spec?.meta?.dependsOn
    return Array.isArray(declared) ? [...whenDeps, ...declared] : whenDeps
  }

  /**
   * A primitive, so memoizeOne's shallow argument compare still works. Constant for a field that declares no
   * dependencies, so no form pays for cross-field support it does not use.
   */
  let signatureFallback = 0
  export function dependencySignature(parent: any, keys: string[]): string {
    if (keys.length === 0) return ''
    try {
      // Tagged per value: bare JSON collapses undefined, null, NaN and functions all onto `null`, so a dependency
      // moving between them would keep one signature and never re-validate its dependent.
      return JSON.stringify(keys.map((key) => tag(getIn(parent || {}, key))))
    } catch {
      // A value JSON cannot serialize (circular, BigInt) must not throw out of the validator: final-form reports
      // no error for the field, leaves it `validating` forever, and submits. A changing signature re-runs instead.
      signatureFallback += 1
      return `!${signatureFallback}`
    }
  }

  function tag(value: unknown): string | [string, unknown] {
    if (value === undefined) return 'u'
    if (value === null) return 'n'
    if (typeof value === 'number' && Number.isNaN(value)) return 'N'
    if (typeof value === 'function') return 'f'
    return [typeof value, value]
  }
}

// extract to prevent shadowed names etc above
async function runValidator(
  id: string,
  fieldName: string,
  value: any,
  initialValue: any,
  parentPath: string,
  fieldSchema: FieldSchema,
  o: object,
  t: T,
) {
  try {
    if (process.env.NODE_ENV !== 'production') {
      log.debug(
        'validating',
        id,
        fieldName,
        value,
        'initialValue:',
        initialValue,
        'from parentPath:',
        parentPath,
        'options:',
        o,
      )
    }
    await fieldSchema.validate(value, o)
    return undefined
  } catch (err) {
    if (err instanceof Error) {
      if (process.env.NODE_ENV !== 'production') {
        log.debug('invalid', id, fieldName, value, 'with', fieldSchema, 'err.message', err.message)
      }

      const message = t(err.message, { ...(err as any).params, name: fieldName })
      return message
    } else {
      return String(err)
    }
  }
}
