import type { Log } from '@alienfast/logger'
import { shallowEqual } from '@alienfast/ui/util/shallowEqual'
import { shallowEqualDebug } from '@alienfast/ui/util/shallowEqualDebug'
import type { AnyObject } from '@alienfast/validation/base'
import type { Component } from 'react'
import type { ControlConfig } from '../ControlConfig.ts'

export function ffShouldComponentUpdate(
  component: Component<any>,
  log: Log,
  nextPropsArg: any,
  nextState: any,
  _nextContext: any,
): boolean {
  const nextProps: ControlConfig = nextPropsArg
  if (component.props.value !== nextProps.value) {
    if (process.env.NODE_ENV !== 'production') {
      if (log.isDebugEnabled()) {
        log.debug(
          `[${component.props.name}] value differs new:`,
          nextProps.value,
          'old:',
          component.props.value,
        )
      }
    }
    return true
  }

  if (component.state && !shallowEqual(component.state, nextState)) {
    if (process.env.NODE_ENV !== 'production') {
      if (log.isDebugEnabled()) {
        const dirty: string[] = []
        shallowEqualDebug(dirty, 'state', component.state, nextState)
        log.debug(`[${component.props.name}] state is dirty`, dirty.join(', '))
      }
    }
    return true
  }

  // all props
  const propsDiff = !shallowEqual(component.props, nextProps)
  if (process.env.NODE_ENV !== 'production') {
    if (log.isDebugEnabled()) {
      if (propsDiff) {
        const dirty: string[] = []
        shallowEqualDebug(dirty, 'props', component.props, nextProps as any as AnyObject)
        log.debug(`[${component.props.name}] props is dirty`, dirty.join(', '))
      } else {
        log.debug(`[${component.props.name}] no change`)
      }
    }
  }
  return propsDiff
}
