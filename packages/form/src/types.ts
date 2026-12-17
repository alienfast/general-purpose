export type Labels = 'placeholder' | 'floating'
export type Margin = 'none' | 'dense' | 'normal'

/**
 * All standard components exposed by `material-ui` use unknown, so we use stronger types from our chosen stack.
 */
export type ExtendMuiControl<C, Removals extends keyof C = never> = Omit<
  C,
  | 'defaultValue' // only used in uncontrolled components (value is provided via DOM instead of enclosing form)
  | 'name'
  // required-ness is schema-driven: the asterisk derives from the yup field schema via Validators.isFieldRequired
  // (see useValidator.tsx). A `required` prop here would only paint an asterisk decoupled from actual validation, so
  // we omit MUI's `required` from every control built on this type. Declare `.required()` in the schema instead.
  | 'required'
  | 'type'
  | 'value'
  | Removals
>
