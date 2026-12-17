import { ConfigProvider } from '@alienfast/ui/config-provider/ConfigProvider'
import { TenantNavigationContext } from '@alienfast/ui/TenantNavigation'
import { useApolloClient } from '@apollo/client/react'
import type { Theme } from '@mui/material'
import { LocalizationProvider } from '@mui/x-date-pickers'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import type { ReactNode } from 'react'

const tenantNavigation = { push: () => {}, pushTo: () => {}, tenantName: 'mock-tenant' }

/** The providers a host application mounts at its root. */
export function MockedRoot({ children, theme }: { children?: ReactNode; theme: Theme }) {
  const client = useApolloClient()
  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <ConfigProvider client={client} routes={{}} theme={theme}>
        <TenantNavigationContext value={tenantNavigation}>{children}</TenantNavigationContext>
      </ConfigProvider>
    </LocalizationProvider>
  )
}
