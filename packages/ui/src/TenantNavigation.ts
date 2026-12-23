'use client'

import { createContext, useContext } from 'react'
import type { AppLocationDescriptor } from './navigation.ts'

/**
 * Provides tenant-aware navigation for a multi-tenant host whose routes are prefixed with the tenant's name. Used by useClick and PathCollapse.
 *
 * - `push` navigates within the current tenant (auto-prefixes /{tenantName}/{path})
 * - `pushTo` navigates to a specific tenant (for cross-tenant switches), including the unprefixed 'public' routes
 *   that sit outside any tenant: `pushTo('public', '/sign-in')`.
 *
 * - `pathname` is the current path, which active links and `PathCollapse` match against
 *
 * The host supplies the provider, wired to whichever router it uses; `useClick` throws on a click when a `to` is given and none is present.
 */
export interface TenantNavigationContextArgs {
  /** The router's current path, without query or hash. It must be reactive (Next's `usePathname()`, say), or active links go stale after a navigation. */
  pathname: string
  tenantName: string
  /** Navigate within the current tenant. Auto-prefixes the tenant path. */
  push: (location: AppLocationDescriptor) => void
  /** Navigate to a specific tenant. Always uses router.push; the host re-derives the current tenant from the URL. */
  pushTo: (tenantName: string, location: AppLocationDescriptor) => void
}

const defaultContext: TenantNavigationContextArgs =
  undefined as unknown as TenantNavigationContextArgs

export const TenantNavigationContext = createContext<TenantNavigationContextArgs>(defaultContext)

export function useTenantNavigation(): TenantNavigationContextArgs {
  const ctx = useContext(TenantNavigationContext)
  if (!ctx) {
    throw new Error('useTenantNavigation() must be used within a tenant navigation provider')
  }
  return ctx
}

/**
 * Returns the TenantNavigation context or null if no provider exists.
 * Used by useClick which needs to be renderable outside a provider when no `to` prop is specified.
 */
export function useTenantNavigationOptional(): TenantNavigationContextArgs | null {
  return useContext(TenantNavigationContext)
}
