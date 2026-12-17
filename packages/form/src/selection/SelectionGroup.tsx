import { Logger } from '@alienfast/logger'
import type { ExtendMui } from '@alienfast/ui/ExtendMui'
import { type FieldSchema, reach } from '@alienfast/validation/base'
import {
  FormControl,
  type FormControlProps,
  FormGroup,
  type FormGroupProps,
  FormHelperText,
  FormLabel,
} from '@mui/material'
import { getIn } from 'final-form'

import { type ReactNode, useContext, useId, useMemo } from 'react'
import { useFormState } from 'react-final-form'

import { FormContext } from '../FormContext.ts'
import { useResolvedTexts } from '../useResolvedTexts.tsx'
import { useLiveRules } from '../useValidator.tsx'

const log = Logger.get('SelectionGroup')

const NO_SUBSCRIPTION = {} as const
const MESSAGE_SUBSCRIPTION = {
  dirtyFieldsSinceLastSubmit: true,
  errors: true,
  submitErrors: true,
  touched: true,
} as const

const asString = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : undefined

type CommonProps = {
  hint?: string
  /**
   * Display _this_ inline e.g. horizontal Form controls
   */
  inline?: boolean
  label?: ReactNode
  row?: FormGroupProps['row']
}

type LabelProps =
  | {
      // must have a `name` if `label` is present
      name: string
      label: ReactNode
    }
  | { name?: string; label?: never }

// `required` omitted for parity with the schema-driven field controls (see types.ts ExtendMuiControl): the group's
// required state follows the schema of the fields inside it, not a manual prop on the wrapper.
export type SelectionGroupProps = ExtendMui<FormControlProps<'div'>, 'required'> &
  CommonProps &
  LabelProps

// export interface FOO extends ExtendMui<FormControlProps<'div'>>, CommonProps, LabelProps {}

/**
 * Create a controlled MUI SelectionGroup, which groups anything inside such as Checkboxes or Switches.
 *
 * A group named for a schema field whose rule can fail shows that field's message under the group, on the same terms as every other field
 * (once visited), in the line it reserves. The field belongs to the value-mode boxes inside it, so the group only reads its state: it
 * never registers the field, which would fix the field's comparison before the boxes' own `isEqual` is known. A name that is not a
 * schema field, or whose rule cannot fail, renders as a plain group.
 */
export const SelectionGroup = (props: SelectionGroupProps) => {
  log.debug('render', props)
  const { children, inline, row, ...rest } = props
  const { label, name } = props
  const { hint } = useResolvedTexts(props)
  const { margin, schema } = useContext(FormContext)
  const helperId = useId()
  const labelId = useId()

  // A name that is not a path in the schema (a layout name such as `layout-group`) is a plain group, so this reach never throws.
  const fieldSchema = useMemo(() => {
    if (!name || !schema) return null
    try {
      return (reach(schema, name) as FieldSchema | undefined) ?? null
    } catch {
      return null
    }
  }, [name, schema])

  // Always live for a named group: whether it can fail follows the form's values for a conditional rule, and a `<Form>` can swap its schema
  // while the group is mounted, which a subscription chosen at mount would never hear about.
  const { canFail } = useLiveRules({ fieldSchema, live: !!name, name: name ?? '' })

  const { dirtyFieldsSinceLastSubmit, errors, submitErrors, touched } = useFormState({
    subscription: name ? MESSAGE_SUBSCRIPTION : NO_SUBSCRIPTION,
  })

  let message: string | undefined
  // `touched` is keyed by the whole field name, unlike the nested `errors`, so `getIn` would read a nested name as absent.
  if (canFail && name && touched?.[name]) {
    // A server rejection is hidden while the selection differs from the one submitted.
    const submitError = dirtyFieldsSinceLastSubmit?.[name]
      ? undefined
      : asString(getIn(submitErrors ?? {}, name))
    message = asString(getIn(errors ?? {}, name)) || submitError
  }

  const helperText = message || hint || (canFail ? ' ' : undefined)
  const describedBy = canFail && helperText?.trim() ? helperId : undefined

  return (
    <FormControl
      {...{ margin, ...rest }}
      {...(canFail && { error: !!message })}
      sx={[!inline && { display: 'flex' }]}
    >
      {label && (
        <FormLabel htmlFor={props.name} id={labelId}>
          {label}
        </FormLabel>
      )}
      {/* A role-less `div` is not announced with its description: a group that can fail is a `group`, keyed on the rule so the role holds still. */}
      <FormGroup
        aria-describedby={describedBy}
        aria-labelledby={canFail && label ? labelId : undefined}
        role={canFail ? 'group' : undefined}
        row={row}
      >
        {children}
      </FormGroup>
      <FormHelperText data-test="HelperText" id={canFail ? helperId : undefined}>
        {canFail ? helperText : hint}
      </FormHelperText>
    </FormControl>
  )
}
