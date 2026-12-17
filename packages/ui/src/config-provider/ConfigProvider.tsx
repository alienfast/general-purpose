import { Logger } from '@alienfast/logger'
import type { ApolloClient } from '@apollo/client'
import { StyledEngineProvider, type Theme, ThemeProvider } from '@mui/material'
import CssBaseline from '@mui/material/CssBaseline'
import { memo, type ReactNode } from 'react'

import { propsAreEqual } from '../util/propsAreEqual.ts'
import { ConfigContext } from './ConfigContext.ts'

// Augmentation https://mui.com/material-ui/customization/theming/#typescript
declare module '@mui/material/styles' {
  interface Theme {}
}

const log = Logger.get('ConfigProvider')

export interface ConfigProviderProps {
  children: ReactNode
  client: ApolloClient
  routes: any
  theme: Theme
}

export const ConfigProvider = memo((props: ConfigProviderProps) => {
  const { children, client, routes, theme } = props
  return (
    <StyledEngineProvider injectFirst>
      <ThemeProvider theme={theme}>
        <ConfigContext.Provider
          value={{
            client,
            routes,
            theme,
          }}
        >
          <CssBaseline enableColorScheme />
          {children}
        </ConfigContext.Provider>
      </ThemeProvider>
    </StyledEngineProvider>
  )
}, propsAreEqual(log))
