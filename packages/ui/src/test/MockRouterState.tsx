import { useMemo } from 'react'
import type { AppLocationDescriptor } from '../navigation.ts'
import { TenantNavigationContext } from '../TenantNavigation.ts'

export type MockRouterStateProps = {
  children: any
  params?: Record<string, string | string[] | undefined>
  hash?: string
  pathname?: string
}

/**
 * Provides a mock TenantNavigationContext for stories: `params.tenant` names the mocked tenant and `pathname` is the current path.
 */
export const MockRouterState = (props: MockRouterStateProps) => {
  const { children, params, pathname = '/' } = props

  const tenantNav = useMemo(
    () => ({
      pathname,
      push: (_location: AppLocationDescriptor) => {},
      pushTo: (_name: string, _location: AppLocationDescriptor) => {},
      tenantName: typeof params?.tenant === 'string' ? params.tenant : 'mock-tenant',
    }),
    [params, pathname],
  )

  return <TenantNavigationContext value={tenantNav}>{children}</TenantNavigationContext>
}
