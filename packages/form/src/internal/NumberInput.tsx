import { Logger } from '@alienfast/logger'
import { propsAreEqual } from '@alienfast/ui/util/propsAreEqual'
import type { ChangeEvent, HTMLAttributes, Ref } from 'react'

import { memo, useCallback } from 'react'
import {
  type NumberFormatValues,
  NumericFormat,
  type NumericFormatProps,
  type OnValueChange,
  type SourceInfo,
} from 'react-number-format'

const log = Logger.get('NumberInput')

export type NumberChangeEvent = ChangeEvent<{ name: string; value: number | null }>

export interface NumberInputProps
  extends Omit<
    NumericFormatProps,
    | 'defaultValue'
    | 'getInputRef'
    | 'name'
    | 'onChange'
    | 'onValueChange'
    | 'type'
    | 'size'
    | keyof HTMLAttributes<unknown>
  > {
  prefix?: string // the omit from HTMLAttributes kills it

  // expected as this is an internal component used by TextBase
  name: string
  onChange?: (event: NumberChangeEvent) => void
}

/**
 * utility to pick relevant props
 */
export const separateProps = <P extends NumberInputProps>(
  props: P,
): {
  props: Partial<NumericFormatProps<unknown>>
  other: Omit<
    P,
    | 'allowedDecimalSeparators'
    | 'allowLeadingZeros'
    | 'allowNegative'
    | 'decimalScale'
    | 'decimalSeparator'
    | 'displayType'
    | 'fixedDecimalScale'
    //| 'format'
    | 'isAllowed'
    //| 'mask'
    | 'prefix'
    | 'suffix'
    | 'thousandsGroupStyle'
    | 'thousandSeparator'
    // | 'type'
  >
} => {
  const {
    allowedDecimalSeparators,
    allowLeadingZeros,
    allowNegative,
    decimalScale,
    decimalSeparator,
    displayType,
    fixedDecimalScale,
    // format,
    isAllowed,
    // mask,
    prefix,
    suffix,
    thousandsGroupStyle,
    thousandSeparator,
    // type,
    ...other
  } = props

  return {
    other,
    props: {
      allowedDecimalSeparators,
      allowLeadingZeros,
      allowNegative,
      decimalScale,
      decimalSeparator,
      displayType,
      fixedDecimalScale,
      // format,
      isAllowed,
      // mask,
      prefix,
      suffix,
      thousandSeparator,
      thousandsGroupStyle,
      // type,
    },
  }
}

/**
 * NumericFormat as a numeric standard input
 * https://github.com/s-yadav/react-number-format
 */

const NumericFormatCustom = (props: NumberInputProps & { ref?: Ref<HTMLInputElement> }) => {
  const { onChange, ref, ...rest } = props

  const handleValueChange: OnValueChange = useCallback(
    (values: NumberFormatValues, _sourceInfo: SourceInfo) => {
      log.debug('onValueChange', values)
      const { value, floatValue } = values

      const changeEvent: NumberChangeEvent = {
        target: {
          name: props.name,
          value: value === '' ? null : floatValue !== undefined ? floatValue : null,
        },
      } as unknown as NumberChangeEvent // casting to appease TS

      onChange?.(changeEvent)
    },
    [onChange, props.name],
  )

  log.debug('render', props)
  // must be a `text` type input to avoid browser rendering of numbers
  // use type tel to get mobile keyboards to switch to numbers

  const spread = {
    ...(rest as any),
    getInputRef: ref,
    onValueChange: handleValueChange,
    type: 'tel',
  }

  // biome-ignore lint: TS2590 triggers in @alienfast/form tsconfig — @ts-expect-error fails in the other direction
  // @ts-ignore
  return <NumericFormat {...spread} />
}

export const NumberInput = memo(NumericFormatCustom, propsAreEqual(log))
