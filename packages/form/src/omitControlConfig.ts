import type { ControlConfig } from './ControlConfig.ts'

export type OmitControlConfigResult<P extends ControlConfig> = Omit<
  P,
  //keyof ControlConfig
  | 'afterSubmit'
  | 'allowNull'
  | 'beforeSubmit'
  | 'data'
  | 'defaultValue'
  | 'format'
  | 'formatOnBlur'
  | 'initialValue'
  | 'isEqual'
  | 'multiple'
  | 'parse'
  | 'subscription'
  | 'type'
  | 'validate'
  | 'validateFields'
  | 'value'
  | 'name'
  | 'schema'
  | 'collapseHelperText'
  | 'hint'
  | 'label'
  | 'placeholder'
>

// ts(2312) An interface can only extend an object type or intersection of object types with statically known members.
// export interface OmitControlConfigResult<
//   FieldValue,
//   P extends ControlConfig,
// > extends Omit<P, keyof ControlConfig> {}

export const omitControlConfig = <P extends ControlConfig>(
  props: P,
): OmitControlConfigResult<P> => {
  const {
    afterSubmit,
    allowNull,
    beforeSubmit,
    data,
    defaultValue,
    format,
    formatOnBlur,
    initialValue,
    isEqual,
    multiple,
    parse,
    subscription,
    type,
    validate,
    validateFields,
    value,
    //
    name,
    schema,
    //
    collapseHelperText,
    hint,
    label,
    placeholder,
    //
    ...rest
  } = props

  return rest
}
