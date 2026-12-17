/**
 * Pure navigation utility functions and types.
 * No React contexts or hooks — just helpers for path resolution and matching.
 */

/**
 * A location descriptor that can be a simple pathname string
 * or an object with pathname, search, and hash.
 */
export type AppLocationDescriptor = string | { pathname: string; search?: string; hash?: string }

/**
 * Extract pathname from an AppLocationDescriptor.
 */
export function toPathname(location: AppLocationDescriptor): string {
  return typeof location === 'string' ? location : location.pathname
}

/**
 * Resolve an AppLocationDescriptor to a full href string.
 */
export function resolveHref(location: AppLocationDescriptor): string {
  if (typeof location === 'string') return location
  let href = location.pathname
  if (location.search) href += location.search
  if (location.hash) href += `#${location.hash}`
  return href
}

/**
 * Parse a full path into [tenantName, relativePath] for use with pushTo.
 * E.g., '/acme/widgets/123' → ['acme', '/widgets/123']
 */
export function parseTenantPath(fullPath: string): [tenantName: string, relativePath: string] {
  const [, tenantName = '', ...rest] = fullPath.split('/')
  return [tenantName, `/${rest.join('/')}`]
}

/**
 * Validates a redirect path from a `?next=` query parameter.
 * Rejects anything browsers would interpret as cross-origin: protocol-relative (`//evil.com`),
 * backslash-prefixed (`/\evil.com`, IE-era quirk), and any value not beginning with `/` — which
 * covers absolute `scheme://` URLs like `https://evil.com`. Prevents open-redirect via crafted phishing links.
 * Also rejects values containing ASCII TAB (0x09), LF (0x0A), or CR (0x0D): the WHATWG URL parser strips those
 * characters before parsing, so `"/\t//evil.com"` collapses to `"///evil.com"` → cross-origin `https://evil.com`.
 * Also rejects `/api/*` paths — those are route handlers (JSON / redirect endpoints), never
 * client-navigable pages; a post-auth redirect-back to one 404s.
 *
 * **Caller invariant**: the returned value MUST be passed directly to the navigation sink with no further decoding
 * (e.g. no `decodeURIComponent`). Validation operates on the literal string received, so `/%09//evil.com` is correctly
 * treated as a safe same-origin path — but decoding a percent-encoded control character after this function returns
 * would re-collapse it cross-origin and silently reintroduce the open redirect. `safeRedirectPath` must be the last
 * transform before the value reaches the sink.
 *
 * @returns The path if safe, or null if missing/invalid.
 */
export function safeRedirectPath(next: string | null | undefined): string | null {
  if (!next?.startsWith('/')) return null
  if (/[\t\n\r]/.test(next)) return null // WHATWG URL strips these; /\t//evil.com → cross-origin
  if (next.startsWith('//') || next.startsWith('/\\')) return null
  // /api/* paths are route handlers (JSON / redirect endpoints), never client-navigable pages. A post-auth redirect-back to one 404s.
  if (firstPathSegment(next) === 'api') return null
  return next
}

/**
 * The first path segment of a `/`-rooted path, ended by `/`, `?` or `#` — empty for `/`, `/?x=1` and `/#a`. Segments the way routing does, so
 * `/api?x=1` and `/api#x` are `api`.
 */
export function firstPathSegment(path: string): string {
  return path.slice(1).split(/[/?#]/, 1)[0] ?? ''
}

/**
 * Check if current pathname matches a target path (with optional tenant prefix).
 */
export function matchesPathname(
  exact: boolean,
  pathname: string,
  to: string,
  tenantName?: string,
): boolean {
  const tenantPath = tenantName && tenantName !== 'public' ? `/${tenantName}` : ''
  const path = to === '/' ? tenantPath : `${tenantPath}${to}`
  return exact ? pathname === path : pathname.includes(path)
}

/**
 * Like matchesPathname's non-exact branch, but bounded to a path SEGMENT rather than a raw substring — `/projects`
 * matches `/projects` and `/projects/7`, never `/admin/projects`, which merely contains the same characters mid-segment.
 */
export function matchesPathnamePrefix(pathname: string, to: string, tenantName?: string): boolean {
  const tenantPath = tenantName && tenantName !== 'public' ? `/${tenantName}` : ''
  const path = to === '/' ? tenantPath : `${tenantPath}${to}`
  return pathname === path || pathname.startsWith(`${path}/`)
}
