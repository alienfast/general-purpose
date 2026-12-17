import { TextBase, type TextBaseProps } from '../internal/TextBase.tsx'

// export interface SelectProps extends SelectControlConfig, Omit<TextBaseProps, 'value'> {}
export interface SelectProps extends Omit<TextBaseProps, 'value'> {}

export const Select = (props: SelectProps) => {
  return <TextBase<string[] | number[] | string | number> select {...props} />
}
