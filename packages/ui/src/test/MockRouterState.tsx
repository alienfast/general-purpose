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
 * Provides a mock TenantNavigationContext for stories; `params.tenant` names the mocked tenant.
 * Storybook's @storybook/nextjs-vite handles mocking next/navigation
 * (usePathname, useParams, useRouter) natively.
 */
export const MockRouterState = (props: MockRouterStateProps) => {
  const { children, params } = props

  const tenantNav = useMemo(
    () => ({
      push: (_location: AppLocationDescriptor) => {},
      pushTo: (_name: string, _location: AppLocationDescriptor) => {},
      tenantName: typeof params?.tenant === 'string' ? params.tenant : 'mock-tenant',
    }),
    [params],
  )

  return <TenantNavigationContext value={tenantNav}>{children}</TenantNavigationContext>
}
