import type { KeyboardEvent, MouseEvent } from 'react'

// @see https://github.com/ReactTraining/react-router/blob/master/modules/Link.js#L12
export function isModified(event: KeyboardEvent<any>): boolean {
  return !!(
    event.metaKey ||
    event.altKey ||
    event.ctrlKey ||
    (event.keyCode || event.which) === 16
  ) /* shift */
}

// @see https://github.com/ReactTraining/react-router/blob/master/modules/Link.js#L8
export function isLeftClick(event: MouseEvent<any>): boolean {
  return event.button === 0
}
