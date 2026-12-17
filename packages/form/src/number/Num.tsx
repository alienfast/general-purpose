import { Logger } from '@alienfast/logger'

import { NumberInput, type NumberInputProps, separateProps } from '../internal/NumberInput.tsx'
import { TextBase, type TextBaseProps } from '../internal/TextBase.tsx'

const log = Logger.get('Number')

export interface NumProps
  extends Omit<
      TextBaseProps,
      'autoComplete' | 'format' | 'onChange' | 'type' | 'value' | 'validate'
    >,
    NumberInputProps {}

/**
 * Create a controlled MUI number TextField.
 *
 * https://github.com/s-yadav/react-number-format
 */
export const Num = (props: NumProps) => {
  log.debug('render', props)

  const { props: numberInputProps, other } = separateProps(props)
  const {
    slotProps,
    onChange, // we want to expose the numeric onChange, and TextBase is also possibly string. hack this for now
    ...rest
  } = other
  // Pass numberInputProps via slotProps.htmlInput - MUI forwards these to inputComponent
  return (
    <TextBase<number>
      {...rest}
      slotProps={{
        ...slotProps,
        htmlInput: {
          ...slotProps?.htmlInput,
          ...numberInputProps,
        } as any,
        input: {
          ...slotProps?.input,
          inputComponent: NumberInput,
        } as any,
      }}
      onChange={onChange as unknown as TextBaseProps['onChange']}
      type="number"
    />
  )
}
