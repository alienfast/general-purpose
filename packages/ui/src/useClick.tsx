'use client'

import { cx } from '@emotion/css'
import { useEventCallback } from '@mui/material'
import { usePathname } from 'next/navigation'
import type {
  HTMLAttributeAnchorTarget,
  MouseEvent,
  MouseEventHandler,
  ReactEventHandler,
} from 'react'

import { eventBus } from './EventBus.tsx'
import {
  type AppLocationDescriptor,
  matchesPathname,
  matchesPathnamePrefix,
  resolveHref,
  toPathname,
} from './navigation.ts'
import { useTenantNavigationOptional } from './TenantNavigation.ts'

interface Clickable {
  onClick?: MouseEventHandler<any> | undefined // EventHandler<any>
  target?: HTMLAttributeAnchorTarget | undefined
}

export interface UseClickProps<TBaseProps extends Clickable> {
  activeClassName?: string
  /**
   * Matches `to` as a path SEGMENT prefix rather than `exact`'s raw substring — `/projects` is active on `/projects` and
   * `/projects/7` but not `/admin/projects`. Takes priority over `exact` when set; use it for a collapsed nav/menu entry
   * that must stay active across an entire subtree.
   */
  activePrefix?: boolean
  className?: string
  emit?: string | { [key: string]: any }
  /**
   * exact matching for application of activeClassName
   */
  exact?: boolean
  onClick?: TBaseProps['onClick']
  target?: TBaseProps['target']
  /**
   * To be used in conjunction with `to`
   */
  tenantName?: string
  /**
   * Path without tenant
   */
  to?: AppLocationDescriptor
}

export interface UseClickResult {
  // active: boolean
  className?: string
  onClick: ReactEventHandler<any>
  /**
   * Prevent native <a> navigation in capture phase so that child elements
   * calling stopPropagation() don't accidentally trigger browser navigation.
   * Modified clicks (ctrl, shift, etc.) are left alone for "Open in new tab".
   */
  onClickCapture?: ReactEventHandler<any>
  /**
   * Fabricated href from `to` in order to support right-click open in new tab
   */
  href?: string

  target?: HTMLAttributeAnchorTarget | undefined
}

export const useClickPick = <T extends Clickable, P extends UseClickProps<T>>(
  p: P,
): UseClickProps<T> => ({
  activeClassName: p.activeClassName,
  activePrefix: p.activePrefix,
  className: p.className,
  emit: p.emit,
  exact: p.exact,
  onClick: p.onClick,
  target: p.target,
  tenantName: p.tenantName,
  to: p.to,
})

export const useClickOmit = <T extends Clickable, P extends UseClickProps<T>>(
  p: P,
): Omit<P, keyof UseClickProps<T>> => {
  const {
    activeClassName,
    activePrefix,
    className,
    emit,
    exact,
    onClick,
    target,
    tenantName,
    to,
    ...rest
  } = p
  return rest
}

export const useClick = <T extends Clickable, P extends UseClickProps<T>>(
  props: P,
): UseClickResult => {
  const {
    activeClassName,
    activePrefix = false,
    className: classNameProp,
    emit,
    exact = false,
    onClick,
    target,
    tenantName,
    to,
  } = props
  const pathname = usePathname()
  const tenantNav = useTenantNavigationOptional()
  let active = false
  let href: string | undefined
  if (to) {
    const resolved = resolveHref(to)
    // 'public' is prefixless, matching matchesPathname below and the host's tenant navigation (which handles the actual
    // click), so a /public-prefixed href is never built.
    href = tenantName && tenantName !== 'public' ? `/${tenantName}${resolved}` : resolved
    active = activePrefix
      ? matchesPathnamePrefix(pathname, toPathname(to), tenantName)
      : matchesPathname(exact, pathname, toPathname(to), tenantName)
  }

  let className: string | undefined
  if (active && activeClassName) {
    className = cx(classNameProp, { [activeClassName]: active })
  } else {
    className = classNameProp
  }

  /**
   * Handle route navigation on click.
   */
  const routeClick = useEventCallback((event: MouseEvent<any>) => {
    if (onClick) {
      onClick(event)
    }

    // Let the browser handle the link with the computed href if the event
    // wasn't an unmodified left click, or if the link has a target other
    // than _self. Native <a> default is already prevented by onClickCapture.
    if (
      event.metaKey ||
      event.altKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.button !== 0 ||
      (target && target !== '_self')
    ) {
      return
    }

    if (!tenantNav) {
      throw new Error('useClick: `to` requires a tenant navigation provider')
    }

    if (tenantName) {
      tenantNav.pushTo(tenantName, to as AppLocationDescriptor)
    } else {
      tenantNav.push(to as AppLocationDescriptor)
    }
  })

  const click = useEventCallback((event: MouseEvent<any>) => {
    // handle the route (and it also calls the props.onClick handler)
    if (to) {
      routeClick(event)
    } else {
      // need to handle onClick here if `to` isn't specified
      if (onClick) {
        onClick(event)
      }
    }

    // handle the emit
    if (emit) {
      if (typeof emit === 'string') {
        eventBus.emit(emit)
      } else {
        for (const eventType of Reflect.ownKeys(emit).map((key) => String(key))) {
          const options = emit[eventType]
          if (Array.isArray(options)) {
            eventBus.emit(eventType, ...options)
          } else {
            const { delay, ...restOptions } = options
            if (delay) {
              eventBus.emitDelayed(delay, eventType, restOptions)
            } else {
              eventBus.emit(eventType, options)
            }
          }
        }
      }
    }
  })

  return {
    // active,
    className,
    href,
    onClick: (event: MouseEvent<any>) => click(event),
    onClickCapture: href
      ? (event: MouseEvent<any>) => {
          // Prevent native <a> navigation for unmodified left clicks.
          // Modified clicks (ctrl+click, etc.) fall through for "Open in new tab".
          if (
            !event.metaKey &&
            !event.altKey &&
            !event.ctrlKey &&
            !event.shiftKey &&
            event.button === 0 &&
            (!target || target === '_self')
          ) {
            event.preventDefault()
          }
        }
      : undefined,
    target,
  }
}
