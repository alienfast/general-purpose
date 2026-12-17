import { Logger } from '@alienfast/logger'
import { memo } from 'react'

import { ffPropsAreEqual } from '../ffPropsAreEqual.ts'
import { TextBase, type TextBaseProps } from '../internal/TextBase.tsx'

const log = Logger.get('Text')

export interface TextProps extends TextBaseProps {}

function parse(inputValue: any, name: string): any {
  let value: null | string = inputValue
  if (!value || value.trim() === '') {
    value = null
  }

  log.debug('parse', name, value)
  return value
}

function _Text(props: TextProps) {
  return <TextBase parse={parse} {...props} />
}

// this memo+comparator causes huge problems with typescript and generics.
// @see https://github.com/DefinitelyTyped/DefinitelyTyped/issues/37087#issuecomment-656596623
export const Text = memo(_Text, ffPropsAreEqual(log)) as typeof _Text
