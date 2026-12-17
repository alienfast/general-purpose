import { Logger } from '@alienfast/logger'

import { Text, type TextProps } from './Text.tsx'

const log = Logger.get('Password')

export interface PasswordProps extends TextProps {}

export const Password = (props: PasswordProps) => {
  log.debug('render', props)
  return <Text {...props} type="password" />
}
