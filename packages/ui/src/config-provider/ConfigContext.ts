import type { Theme } from '@mui/material'
import { createContext } from 'react'

export interface ConfigContextArgs {
  routes: any
  theme: Theme
}

export interface WithConfigContext {
  config: ConfigContextArgs
}

export const ConfigContext = createContext<ConfigContextArgs>({} as ConfigContextArgs)
