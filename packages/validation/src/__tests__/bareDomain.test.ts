import { describe, expect, it } from 'vitest'

import '../bareDomain.ts'
import { string } from '../base/yup.ts'

const ch = (code: number): string => String.fromCharCode(code)

// Through the real schema, not the predicate: the string factory applies yup's .trim() transform before every test, so
// only a schema-level run sees what the rule is actually handed.
describe('string().bareDomain() through the real schema', () => {
  const schema = string().bareDomain()
  const accepts = async (value: string): Promise<boolean> =>
    schema.validate(value).then(
      () => true,
      () => false,
    )

  it.each([
    ['a two-label domain', 'acme.com'],
    ['a multi-label domain', 'mail.acme.co.uk'],
    ['a punycode label', 'xn--80ak6aa92e.com'],
    ['a punycode TLD', 'example.xn--p1ai'],
    ['the longest legal punycode TLD', `example.xn--${'a'.repeat(59)}`],
    ['an uppercase domain', 'ACME.COM'],
    ['a hyphen inside a label', 'my-host.example.com'],
    ['surrounding ASCII spaces', '  acme.com  '],
    ['the longest legal label', `${'a'.repeat(63)}.com`],
    ['the longest legal domain', `${'a.'.repeat(125)}abc`],
  ])('accepts %s', async (_label, value) => {
    expect(await accepts(value)).toBe(true)
  })

  it.each([
    ['a single label', 'acme'],
    ['an email address', 'bob@acme.com'],
    ['a URL', 'https://acme.com'],
    ['a trailing slash', 'acme.com/'],
    ['a leading hyphen', '-acme.com'],
    ['a trailing hyphen', 'acme-.com'],
    ['an inner space', 'ac me.com'],
    ['an empty label', 'acme..com'],
    ['a trailing dot', 'acme.com.'],
    ['a numeric TLD', 'acme.c0m'],
    ['a one-letter TLD', 'acme.c'],
    ['a 64-character punycode TLD', `example.xn--${'a'.repeat(60)}`],
    ['a bare punycode prefix as the TLD', 'example.xn--'],
    ['a 64-character label', `${'a'.repeat(64)}.com`],
    ['a 254-character domain', `${'a.'.repeat(125)}abcd`],
    // Stripping these and accepting the result would submit a value that differs from the one on screen.
    ['an inner zero-width space', `ac${ch(0x200b)}me.com`],
    ['an inner tab', `ac${ch(9)}me.com`],
  ])('rejects %s', async (_label, value) => {
    expect(await accepts(value)).toBe(false)
  })

  // Sized off literals so the two arms straddle the 253-character bound rather than re-scaling with it.
  it('pins the length fixtures either side of the 253-character bound', () => {
    expect(`${'a.'.repeat(125)}abc`.length).toBe(253)
    expect(`${'a.'.repeat(125)}abcd`.length).toBe(254)
  })

  it('pins the punycode TLD fixtures either side of the 63-character bound', () => {
    expect(`xn--${'a'.repeat(59)}`.length).toBe(63)
    expect(`xn--${'a'.repeat(60)}`.length).toBe(64)
  })

  it('reports the invalidBareDomain message key', async () => {
    await expect(schema.validate('acme')).rejects.toMatchObject({ message: 'invalidBareDomain' })
  })

  it('leaves an empty value to .required()', async () => {
    expect(await accepts('')).toBe(true)
  })
})
