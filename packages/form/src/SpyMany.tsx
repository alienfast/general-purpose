/**
 * Subscribe to specific field values and receive a re-render when only their values change.
 * Converted to React 19 function component with hooks while maintaining re-render optimization.
 *
 * This ends up being quite similar (but perhaps a bit more straight-forward)
 * to a newer sample but reduced to values only instead of state:
 * @see https://github.com/final-form/react-final-form#fields-component
 */
import { Logger } from '@alienfast/logger'
import type { FieldState, FormApi, Unsubscribe } from 'final-form'

import { type FC, type ReactNode, useEffect, useRef, useState } from 'react'
import { useForm } from 'react-final-form'

const log = Logger.get('SpyMany')

export interface Values {
  [key: string]: any
}

export interface SpyManyState {
  values: Values
}

export interface SpyManyProps {
  names: string[]
  children: (values: Values) => ReactNode
}

const SpyManyComponent: FC<SpyManyProps & { reactFinalForm: FormApi }> = ({
  names,
  children,
  reactFinalForm,
}) => {
  const [values, setValues] = useState<Values>({})
  const mountedRef = useRef(false)
  const unsubscriptionsRef = useRef<Unsubscribe[]>([])

  useEffect(() => {
    mountedRef.current = true

    // Clear any existing subscriptions
    unsubscriptionsRef.current.forEach((unsubscribe) => {
      unsubscribe()
    })
    unsubscriptionsRef.current = []

    if (!reactFinalForm) {
      throw new Error('Must be wrapped in a <Form />')
    }

    if (names && names.length > 0) {
      names.forEach((name) => {
        // Subscribe to field state updates
        const unsubscribe = reactFinalForm.registerField(
          name,
          ({ value }: FieldState<any>) => {
            setValues((currentValues) => {
              if (currentValues[name] !== value) {
                return { ...currentValues, [name]: value }
              }
              return currentValues
            })
          },
          {
            // FieldSubscription: the list of values you want to be updated about
            value: true,
          },
        )

        unsubscriptionsRef.current.push(unsubscribe)
      })
    }

    return () => {
      // Cleanup subscriptions
      unsubscriptionsRef.current.forEach((unsubscribe) => {
        unsubscribe()
      })
      unsubscriptionsRef.current = []
      mountedRef.current = false
    }
  }, [names, reactFinalForm])

  log.debug(`Spied`, values, 'for', names)
  return children(values)
}

export const SpyMany: FC<SpyManyProps> = (props: SpyManyProps) => (
  <SpyManyComponent reactFinalForm={useForm()} {...props} />
)
