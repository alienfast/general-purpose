import type { T } from '@alienfast/common/i18n/T'
import { mergeWith, nonNullMerger } from '@alienfast/common/util/mergeWith'
import { Logger } from '@alienfast/logger'
import { inheritLayoutStyle } from '@alienfast/ui/Div'
import type { Stylable } from '@alienfast/ui/ExtendMui'
import { Suspense } from '@alienfast/ui/Suspense'
import {
  type AnyObject,
  type ObjectSchema,
  type ValidateOptions,
  validatorOptionsMerge,
} from '@alienfast/validation/base'
import { useEventCallback } from '@mui/material'
import { FORM_ERROR } from 'final-form'

import { lazy, memo, type ReactElement, type ReactNode, type Ref, useMemo, useRef } from 'react'
import {
  Form as FForm,
  type FormProps as FFormProps,
  type FormRenderProps,
  FormSpy,
} from 'react-final-form'
import { useTranslation } from 'react-i18next'
import type { SetOptional } from 'type-fest'
import warning from 'warning'

import { FormContext } from './FormContext.ts'
import { createScrollToErrorDecorator } from './internal/createScrollToErrorDecorator.tsx'
import { revalidateEntry } from './mutators.ts'
import type { Labels, Margin } from './types.ts'

const log = Logger.get('Form')

export type FormAnyValues = Record<string, any>
export type FormAnyInitialValues = Partial<FormAnyValues>

/**
 * Form props
 *
 * @prop onSubmit - optional for demos, but required if you want anything to happen
 */
export interface FormProps<
  FormValues = Record<string, any>,
  InitialFormValues extends Partial<FormValues> = Partial<FormValues>,
> extends SetOptional<Omit<FFormProps<FormValues>, 'children' | 'render'>, 'onSubmit'>,
    Stylable {
  /** Name the `<form>` so it exposes `role="form"`; an unnamed form has no landmark role. */
  'aria-label'?: string
  'aria-labelledby'?: string
  children: ((props: FormRenderProps<FormValues>) => ReactElement) | ReactNode
  id?: string
  inheritLayout?: boolean
  /**
   * If 'placeholders', will instruct fields to use labels as placeholders, overwriting any existing placeholder props.
   */
  labels?: Labels
  /**
   * If `dense` | `normal`, will adjust vertical spacing of this and contained components.
   */
  margin?: Margin
  /**
   * Initial model allowing final-form to manage state.
   */
  model?: InitialFormValues
  /**
   * yup schema
   */
  schema?: ObjectSchema<AnyObject>
  /**
   * If not provided, the fallback t is used
   */
  t?: T
  /**
   *
   */
  validateOptions?: ValidateOptions<AnyObject>

  ref?: Ref<HTMLFormElement>
}

const envStorybook = process.env.STORYBOOK // string
const envDev = process.env.NODE_ENV !== 'production'
const shouldLoadStorybookSpy = envDev && envStorybook === 'true'

// Lazy import at module level to avoid re-suspension on every render
const StorybookFormSpy = lazy(() => import('./StorybookFormSpy.tsx'))

/**
 * A Form element that provides:
 *  - a Final Form
 *  - a FormContext for field level validation
 *  - automatic scrolling to error
 *  - a Storybook addon for easier debugging in development.
 */

function FormComponent<
  FormValues = Record<string, any>,
  InitialFormValues extends Partial<FormValues> = Partial<FormValues>,
>(props: FormProps<FormValues, InitialFormValues>) {
  const {
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    children,
    className,
    id,
    inheritLayout: inheritLayoutProp = true,
    initialValues: initialValuesProp,
    labels = 'floating',
    margin = 'none',
    model,
    mutators: mutatorsProp,
    onSubmit,
    ref,
    schema,
    style,
    subscription = {},
    t: tProp,
    validateOptions: validateOptionsProp,
    ...rest
  } = props

  const decoratorRef = useRef<ReturnType<typeof createScrollToErrorDecorator<FormValues>> | null>(
    null,
  )

  const defaultDecorators = useMemo(() => {
    if (!decoratorRef.current) {
      decoratorRef.current = createScrollToErrorDecorator<FormValues>()
    }
    return [decoratorRef.current]
  }, [])

  const submit = useEventCallback((formValue: FormValues) => {
    log.info('submit', formValue)
    const msg = 'onSubmit was not provided to Form and is required.'

    warning(false, msg)
    return { [FORM_ERROR]: msg }
  })

  // Last, so a caller's own key cannot replace what the date fields depend on. Memoized because react-final-form re-applies `mutators` on a new identity.
  const mutators = useMemo(() => ({ ...mutatorsProp, revalidateEntry }), [mutatorsProp])

  if (model && initialValuesProp) {
    throw new Error(
      'Use of both `model` and `initialValues` is disallowed on FForm.  ' +
        'Use `initialValues` for full state FForm management, or use `model` for initial model state ' +
        'and let FForm handle all FForm state management.',
    )
  }

  log.debug('render', props)

  const initialValues: FFormProps<FormValues>['initialValues'] = useMemo(() => {
    let i: FFormProps<FormValues>['initialValues']
    if (initialValuesProp) {
      // If user provides `initialValues`, use it and do not prepare from model/schema.
      // In this case, user is handling all state management.
      i = initialValuesProp
      log.debug('initialValues provided', i)
    } else if (schema && model) {
      // User wants us to prepare default state and FForm will manage all state changes
      i = mergeWith([schema.getDefault(), model || {}], nonNullMerger)
      log.debug('initialValues determined by schema and model', i)
    } else if (!schema && model) {
      // No schema but user wants to provide initial values via model
      i = model
      log.debug('initialValues determined by model', initialValuesProp)
    }
    return i
  }, [initialValuesProp, model, schema])

  if (typeof children !== 'function') {
    warning(
      Object.keys(subscription || {}).length === 0,
      'Using the children render without a subscription will lead to no values being updated',
    )
  }

  // Always setup validate options regardless of schema as field-level validation may reference it.
  //  The `context` inside must be non-null for both our render method and downstream components that may add to it.
  const validateOptions = useMemo(() => {
    const vo = validatorOptionsMerge(validateOptionsProp || {}, {})
    // Set the initialValues on the context so that validators may use them to avoid unnecessary comparison
    const validateContext: ValidateOptions['context'] = vo.context || {}
    vo.context = validateContext
    vo.context.initialValues = initialValues
    return vo
  }, [initialValues, validateOptionsProp])
  const { t: defaultT } = useTranslation('common')

  return (
    <FormContext.Provider
      value={{ id, labels, margin, schema, t: tProp || defaultT, validateOptions }}
    >
      <FForm<FormValues>
        decorators={defaultDecorators}
        initialValues={initialValues}
        mutators={mutators}
        onSubmit={onSubmit || submit}
        subscription={subscription}
        {...rest}
      >
        {(formRenderProps) => {
          // log.debug('render (final form) tProp:', tProp, 'defaultT:', defaultT)
          const { handleSubmit } = formRenderProps
          // We need to keep the values updated in the validateOptions so that validator may use them
          //  but we don't want to mess with current subscriptions of the child. Therefore use a spy.
          return (
            <form
              aria-label={ariaLabel}
              aria-labelledby={ariaLabelledBy}
              className={className}
              id={id}
              noValidate
              onSubmit={handleSubmit}
              style={inheritLayoutProp ? { ...inheritLayoutStyle, ...style } : style}
              ref={ref}
            >
              {typeof children !== 'function' ? children : children(formRenderProps)}
              {/* render the formspy parallel to children so there is no rerendering of all children on value change */}
              <FormSpy subscription={{ values: true }}>
                {({ values }) => {
                  // Set updated values as `parent` so we can derive other values as `parent` for nested validations.
                  ;(validateOptions as any).parent = values

                  log.debug(
                    shouldLoadStorybookSpy
                      ? 'Loading StorybookFormSpy'
                      : 'Skipping StorybookFormSpy',
                    '  envDev:',
                    envDev,
                    '(',
                    typeof envDev,
                    ') envStorybook:',
                    envStorybook,
                    '(',
                    typeof envStorybook,
                    ')',
                  )
                  if (shouldLoadStorybookSpy) {
                    return (
                      <Suspense>
                        <StorybookFormSpy id={id} />
                      </Suspense>
                    )
                  }
                  return null
                }}
              </FormSpy>
            </form>
          )
        }}
      </FForm>
    </FormContext.Provider>
  )
}

export const Form = memo(FormComponent) as typeof FormComponent
