import type { PossibleTypesMap } from '@apollo/client'
import { createContext } from 'react'

export interface PossibleTypesContextArgs {
  possibleTypes: PossibleTypesMap
}

export const PossibleTypesContext = createContext<PossibleTypesContextArgs>(
  {} as PossibleTypesContextArgs,
)
