import type { FormApi } from 'final-form'
import { useForm } from 'react-final-form'

export type Mutators = FormApi['mutators']

/**
 * Optimized rendering to snatch mutators only and avoid subtree rerenders
 */
export const useMutators = () => {
  const { mutators } = useForm()
  return mutators
}
