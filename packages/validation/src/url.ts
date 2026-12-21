import { addMethod, type Maybe, string } from 'yup'

// The parser alone would also take `http:example.com` and any other scheme.
const SCHEME_PREFIX = /^(?:(?:https?|ftp):)?\/\//i

// The parser accepts a value carrying these by rewriting it (tabs and newlines dropped, the ends trimmed, a backslash read as a slash, a space in the path
// encoded), so the string it validates is not the string a form submits.
const REWRITTEN_BY_PARSER = /[\s\p{Cc}\\]/u

const DOTTED_QUAD = /^\d{1,3}(?:\.\d{1,3}){3}$/

// Alphabetic, or the A-label of an internationalized one: the parser hands the host back lowercased and in its ASCII form.
const TLD = /^(?:[a-z]{2,}|xn--[a-z\d-]+)$/

const parse = (value: string): URL | null => {
  try {
    return new URL(value.startsWith('//') ? `https:${value}` : value)
  } catch {
    return null
  }
}

const typedHost = (value: string): string => {
  const authority = value.slice(value.indexOf('//') + 2).split(/[/?#]/, 1)[0] ?? ''
  return authority.slice(authority.lastIndexOf('@') + 1).replace(/:\d*$/, '')
}

/**
 * Replaces yup's own `url()`, whose pattern doubles its running time with each numeric host label, so a short pasted string hangs the page. The platform URL
 * parser is linear but far more permissive than a form wants, so the checks around it restore what yup required: an http, https, ftp or scheme-relative URL
 * whose host is a domain with a TLD or a dotted-quad IPv4. `localhost` and IPv6 stay refused.
 *
 * @see https://github.com/jquense/yup/issues/2244
 */
export const isValidUrl = (value: string): boolean => {
  if (REWRITTEN_BY_PARSER.test(value) || !SCHEME_PREFIX.test(value)) {
    return false
  }
  const url = parse(value)
  if (!url) {
    return false
  }

  const { hostname } = url
  // The parser normalizes `1`, `0x7f.0.0.1` and `010.1.1.1` into dotted quads, so only a host typed in that form counts.
  if (DOTTED_QUAD.test(hostname)) {
    return typedHost(value) === hostname
  }
  const labels = hostname.replace(/\.$/, '').split('.')
  return (
    labels.length > 1 && labels.every((label) => label.length > 0) && TLD.test(labels.at(-1) ?? '')
  )
}

addMethod(string, 'url', function (this, message?: string) {
  return this.test({
    exclusive: true,
    message: message || 'string.url',
    name: 'url',
    skipAbsent: true,
    test: (value: Maybe<string>) => !value || isValidUrl(value),
  })
})
