'use client'

import { createContext, useContext } from 'react'

/**
 * Lets a route ancestor claim a 401 instead of the default capture path — consumed by useQuery (capture-and-throw);
 * see it for what its arms do. A host typically provides two: one on gated routes, which can always act, and
 * one at the root layout, which can only act while a recoverable session is present — an anonymous caller's 401 has nothing to recover, so it must keep
 * the default path rather than suppress it into a dead end.
 *
 * `canHandle` must be pure and idempotent for the moment it is asked — not stateless: an external-store read (a session cookie)
 * is fine. useQuery asks it during render, once per error reference, and calls `handle` from an effect acting on
 * that render's verdict.
 */
export interface UnauthenticatedHandler {
  canHandle(): boolean
  handle(): void
}

const UnauthenticatedHandlerContext = createContext<UnauthenticatedHandler | undefined>(undefined)

export const UnauthenticatedHandlerProvider = UnauthenticatedHandlerContext.Provider

export function useUnauthenticatedHandler(): UnauthenticatedHandler | undefined {
  return useContext(UnauthenticatedHandlerContext)
}
