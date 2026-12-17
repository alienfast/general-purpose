import { Logger } from '@alienfast/logger'
import { ApolloLink, InMemoryCache } from '@apollo/client'
import { MockedProvider, type MockedProviderProps } from '@apollo/client/testing/react'
import { useContext, useState } from 'react'

import { MicrotaskMockLink } from './MicrotaskMockLink.ts'
import { PossibleTypesContext } from './PossibleTypesContext.ts'
import type { ChainedLink } from './responseHold.ts'

const log = Logger.get('MockedApollo')

export interface MockedApolloProps extends MockedProviderProps {
  /**
   * Response holds and request taps chained ahead of the link built from `mocks`, in order. Read and armed once per mount, so a
   * decorator may pass a fresh array every render, and a rerender keeps the gate a play is waiting on. Replaces `link`, so never pass both.
   */
  holds?: readonly ChainedLink[]
}

/**
 * `MockedProvider` over a `MicrotaskMockLink`: a mock answers in a microtask unless its `delay` is a whole wait from 1ms to 2^31-1ms, so the response lands
 * before a play's later-armed `waitFor` deadline can fall due. Such a `delay` keeps its timer and a raw `delay: Number.POSITIVE_INFINITY` still parks;
 * `holds` is the way to park a response a play must release.
 */
export const MockedApollo = (props: MockedApolloProps) => {
  const { cache: cacheProp, children, holds, ...rest } = props
  const { possibleTypes } = useContext(PossibleTypesContext)
  let cache = cacheProp
  if (!cache) {
    log.debug('possibleTypes', possibleTypes)
    cache = new InMemoryCache({ possibleTypes })
  }

  // MockedProvider builds its client once and ignores later props, and a MockLink consumes its mocks per instance, so the link is built once per mount too.
  const [link] = useState(() => {
    const mockLink = () =>
      new MicrotaskMockLink(rest.mocks || [], {
        defaultOptions: rest.mockLinkDefaultOptions,
        showWarnings: rest.showWarnings,
      })
    if (!holds?.length) return rest.link ?? mockLink()
    if (rest.link)
      throw new Error(
        'MockedApollo: `holds` builds its own link from `mocks`; pass `holds` or `link`, not both',
      )
    for (const hold of holds) hold.arm?.()
    return ApolloLink.from([...holds.map((hold) => hold.link), mockLink()])
  })

  return (
    <MockedProvider {...rest} cache={cache} link={link}>
      {children}
    </MockedProvider>
  )
}
