import type { ElementType, HTMLAttributes } from 'react'

export interface HtmlProps extends HTMLAttributes<HTMLSpanElement> {
  children: string
  Component?: ElementType<HTMLAttributes<HTMLSpanElement>>
}

/**
 * Simply render the children as Html content.  If the html content is provided by the user, consider using Sanitize instead.
 */
export function Html(props: HtmlProps) {
  const { children, Component = 'span', ...rest } = props
  // biome-ignore lint/security/noDangerouslySetInnerHtml: the only way to do this, because it is a string of html
  return <Component {...rest} dangerouslySetInnerHTML={{ __html: children }}></Component>
}
