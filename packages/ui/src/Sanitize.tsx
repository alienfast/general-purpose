import DOMPurify from 'dompurify'

import { Html, type HtmlProps } from './Html.tsx'

export interface SanitizeProps extends HtmlProps {
  addAttr?: string[]
}

/**
 * This component will purify html, used when source of inner html to be used can be user-supplied.
 *
 * There is no need for this otherwise.
 */
export function Sanitize(props: SanitizeProps) {
  const { addAttr = ['target'], children, ...rest } = props
  // sanitized to prevent XSS attacks
  const sanitized = DOMPurify.sanitize(children, { ADD_ATTR: addAttr })
  return <Html {...rest}>{sanitized}</Html>
}
