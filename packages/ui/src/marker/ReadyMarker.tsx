'use client'

import { useEffect, useState } from 'react'

import { Marker } from './Marker.tsx'

/**
 * Renders div#Ready only after client-side hydration completes.
 *
 * Under SSR, Marker would be in the initial HTML before React hydrates.
 * E2E tests wait for div#Ready to know the app is interactive — rendering it from
 * SSR would let tests proceed before event handlers are attached.
 */
export const ReadyMarker = () => {
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => setHydrated(true), [])
  return hydrated ? <Marker id="Ready">ready</Marker> : null
}
