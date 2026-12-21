import { describe, expect, it } from 'vitest'

import { string } from '../base/yup.ts'
import { isValidUrl } from '../url.ts'

const ch = (code: number): string => String.fromCharCode(code)

describe('isValidUrl', () => {
  describe('accepts', () => {
    it.each([
      ['an https URL', 'https://example.com'],
      ['a path, query and fragment', 'http://example.com/path/to?x=1&y=2#frag'],
      ['an ftp URL', 'ftp://example.com/file.txt'],
      ['a scheme-relative URL', '//example.com/x'],
      ['an uppercase URL', 'HTTPS://EXAMPLE.COM'],
      ['userinfo and a port', 'https://user:pass@example.com:8080/'],
      ['an empty port', 'http://example.com:'],
      ['a dotted-quad host', 'https://192.168.1.1:3000/x'],
      ['a dotted-quad host behind userinfo', 'http://a@b:c@1.2.3.4:80/x'],
      ['an internationalized domain', 'https://münchen.de'],
      ['an internationalized TLD', 'https://пример.рф'],
      ['a fully qualified host', 'https://example.com.'],
      ['a deep subdomain', 'https://a.b.example.co.uk'],
    ])('%s', (_label, value) => {
      expect(isValidUrl(value)).toBe(true)
    })
  })

  describe('rejects', () => {
    it.each([
      ['an empty string', ''],
      ['a bare domain', 'example.com'],
      ['a scheme without slashes', 'http:example.com'],
      ['a mailto URL', 'mailto:bob@example.com'],
      ['a javascript URL', 'javascript:void(0)'],
      ['a single-label host', 'http://localhost'],
      ['a numeric-ending TLD', 'http://example.co1'],
      ['a single-letter TLD', 'http://example.c'],
      ['an empty host label', 'http://a..com'],
      ['an IPv6 host', 'http://[::1]/'],
      ['a shorthand IPv4 host', 'http://1'],
      ['a hexadecimal IPv4 host', 'http://0x7f.0.0.1'],
      ['a leading-zero IPv4 host', 'http://010.1.1.1'],
      ['an out-of-range IPv4 host', 'http://256.1.1.1'],
      ['an IPv4 host with a trailing dot', 'http://1.2.3.4.'],
      ['an out-of-range port', 'http://example.com:99999'],
      ['a space in the host', 'http://exa mple.com'],
      ['a space in the path', 'http://example.com/a b'],
      ['backslashes for slashes', `http:${ch(92)}${ch(92)}example.com`],
      ['a tab in the host', `http://exa${ch(9)}mple.com`],
      ['a newline in the scheme', `ht${ch(10)}tp://example.com`],
      ['a trailing NUL', `http://example.com${ch(0)}`],
      ['leading padding', ' http://example.com'],
    ])('%s', (_label, value) => {
      expect(isValidUrl(value)).toBe(false)
    })
  })

  // yup's pattern doubles its running time with each numeric label, so on the first of these it would never return. Neither carries a character the checks
  // ahead of the parser refuse, which leaves the parser as the thing a long host reaches.
  describe('returns on a host of thousands of labels', () => {
    it('rejects numeric labels', () => {
      expect(isValidUrl(`//T.${'0.'.repeat(5000)}`)).toBe(false)
    })

    it('accepts alphabetic labels', () => {
      expect(isValidUrl(`https://${'a.'.repeat(5000)}example.com`)).toBe(true)
    })
  })
})

describe('string().url()', () => {
  const schema = string().url()
  const validate = async (value: string | undefined): Promise<boolean> =>
    schema.validate(value).then(
      () => true,
      () => false,
    )

  it('attaches the locale key a form renders', async () => {
    await expect(schema.validate('not a url')).rejects.toMatchObject({ message: 'string.url' })
  })

  // yup's own pattern takes any run of digits as a port, so it accepts this value: a rejection proves the override is the method that ran.
  it('replaces the method yup ships', async () => {
    expect(await validate('http://example.com:99999')).toBe(false)
  })

  it.each([
    ['a URL', 'https://example.com'],
    ['a padded URL, which the string factory trims first', '  https://example.com  '],
    ['an empty string', ''],
    ['an absent value', undefined],
  ])('accepts %s', async (_label, value) => {
    expect(await validate(value)).toBe(true)
  })
})
