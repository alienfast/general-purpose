import { describe, expect, it } from 'vitest'

import { string } from '../base/yup.ts'
import { isEmailRejectionInvisible, isValidEmail } from '../email.ts'

const ch = (code: number): string => String.fromCharCode(code)
const NBSP = ch(0x00a0)
const BOM = ch(0xfeff)
const ZWSP = ch(0x200b)
const IDEOGRAPHIC_SPACE = ch(0x3000)

describe('isValidEmail', () => {
  describe('accepts', () => {
    it.each([
      ['a plain address', 'new.address@example.com'],
      ['an apostrophe in the local part', "pat.o'neil@example.com"],
      ['a non-ASCII local part', 'José.Pérez@example.com'],
      ['a long TLD', 'bob@example.design'],
      ['a .capital TLD', 'x@example.capital'],
      ['an uppercase address', 'BOB@EXAMPLE.COM'],
      ['a plus-tagged local part', 'user+tag@example.com'],
      ['an ASCII-space-padded address', '  padded@example.com  '],
      ['a hyphenated domain', 'a@my-host.example.com'],
      // Sized off literals, never off MAX_LOCAL_OCTETS / MAX_OCTETS — a fixture derived from the constant re-scales with it and
      // stays green against exactly the widening these arms exist to catch.
      ['the longest legal local part', `${'a'.repeat(64)}@example.com`],
      ['the longest legal address', `${'a'.repeat(64)}@${'b'.repeat(185)}.com`],
    ])('%s', (_label, value) => {
      expect(isValidEmail(value)).toBe(true)
    })

    it('pins the longest legal address at exactly 254 octets', () => {
      expect(`${'a'.repeat(64)}@${'b'.repeat(185)}.com`.length).toBe(254)
    })
  })

  describe('rejects', () => {
    it.each([
      ['an empty string', ''],
      ['a bare word', 'not-an-email'],
      ['a comma-joined pair', 'victim@evil.com,staff@example.com'],
      ['a semicolon-joined pair', 'victim@evil.com;staff@example.com'],
      ['two @ signs', 'a@b.com@c.com'],
      ['space-separated trailing junk', 'victim@evil.com ignored-junk'],
      ['leading junk', 'junk victim@evil.com'],
      ['an angle-bracketed address', '<victim@evil.com>'],
      ['a fullwidth comma after the domain', 'victim@evil.com，ignored-junk'],
      ['an arabic comma after the domain', 'victim@evil.com،ignored-junk'],
      ['a missing TLD', 'bob@example'],
      ['a numeric TLD', 'bob@example.co1'],
      ['a quoted local part', '"a,b"@example.com'],
      ['an IP-literal domain', 'bob@[192.168.1.1]'],
      // Only ASCII whitespace counts as padding.
      ['a non-breaking-space-padded address', `${NBSP}bob@example.com`],
      ['a BOM-padded address', `${BOM}bob@example.com`],
      ['a trailing-BOM address', `bob@example.com${BOM}`],
      ['an ideographic-space-padded address', `${IDEOGRAPHIC_SPACE}bob@example.com`],
      ['a zero-width space as the local part', `${ZWSP}@example.com`],
      ['a zero-width space inside the local part', `b${ZWSP}ob@example.com`],
      ['a non-breaking space as the local part', `${NBSP}@example.com`],
      ['a lone surrogate in the local part', `${ch(0xd800)}@example.com`],
      ['a 65-octet local part', `${'a'.repeat(65)}@example.com`],
      ['a 255-octet address', `${'a'.repeat(64)}@${'b'.repeat(186)}.com`],
    ])('%s', (_label, value) => {
      expect(isValidEmail(value)).toBe(false)
    })

    // JS \s covers neither the C0/C1 controls nor U+200B, so a \s-only class would let these through.
    it.each([
      ['NUL', 0],
      ['BEL', 7],
      ['LF', 10],
      ['CR', 13],
      ['DEL', 127],
      ['NEL (C1)', 133],
      ['C1 0x92', 146],
    ])('a %s control character', (_label, code) => {
      expect(isValidEmail(`vic${ch(code)}tim@example.com`)).toBe(false)
      expect(isValidEmail(`victim@example.com${ch(code)}`)).toBe(false)
    })
  })

  it('rejects every C0 and C1 control character in the local part', () => {
    const codes = [
      ...Array(0x20).keys(),
      ...Array(0x21)
        .keys()
        .map((i) => i + 0x7f),
    ]
    const accepted = codes.filter((c) => isValidEmail(`vic${ch(c)}tim@example.com`))
    expect(accepted).toEqual([])
  })
})

describe('isEmailRejectionInvisible', () => {
  it.each([
    ['a NUL control character', `vic${ch(0)}tim@example.com`],
    ['a zero-width space in the local part', `b${ZWSP}ob@example.com`],
    ['a BOM padding the address', `${BOM}bob@example.com`],
  ])('is true for %s', (_label, value) => {
    expect(isEmailRejectionInvisible(value)).toBe(true)
  })

  it.each([
    ['an already-valid address', 'bob@example.com'],
    ['a lone surrogate', `${ch(0xd800)}@example.com`],
    ['a comma-joined pair', 'victim@evil.com,staff@example.com'],
    // The compound-defect arms: a control character coexisting with a defect retyping would not fix.
    [
      'a comma-joined pair carrying a trailing control character',
      `victim@evil.com,staff@example.com${ch(13)}${ch(10)}`,
    ],
    ['a non-email value carrying a control character', `definitely not an email${ch(1)}`],
    ['a 65-octet local part', `${'a'.repeat(65)}@example.com`],
    ['an over-length address', `${'a'.repeat(64)}@${'b'.repeat(186)}.com`],
  ])('is false for %s', (_label, value) => {
    expect(isEmailRejectionInvisible(value)).toBe(false)
  })
})

// The paste-into-an-add-form path: no stored initialValue exists to short-circuit against, so the schema itself
// must classify the defect. Distinct from `isEmailRejectionInvisible`'s unit coverage above, which pins the
// predicate; this pins the MESSAGE KEY the real schema attaches, since that is what a form actually renders.
describe('string().email() surfaces the invisible-character message key', () => {
  const schema = string().email()
  const validate = (value: string) =>
    schema.validate(value, { context: { initialValue: undefined } })

  it('uses the invisible-character key when a format character is the only defect', async () => {
    await expect(validate(`${ZWSP}bob@example.com`)).rejects.toMatchObject({
      message: 'invalidEmailInvisible',
    })
  })

  it('uses the ordinary key for a rejection unrelated to an invisible character', async () => {
    await expect(validate('not-an-email')).rejects.toMatchObject({ message: 'invalidEmail' })
  })
})

// The string factory applies yup's .trim() TRANSFORM, which runs before every test — so a rule written against the test's
// `value` never sees a trailing CR/LF. These go through the real schema, which is the only place that is visible.
describe('string().email() through the real schema', () => {
  const schema = string().email()
  const validate = async (value: string): Promise<boolean> =>
    schema.validate(value, { context: { initialValue: undefined } }).then(
      () => true,
      () => false,
    )

  it.each([
    ['a trailing CRLF', `victim@evil.com${ch(13)}${ch(10)}`],
    ['a trailing LF', `victim@evil.com${ch(10)}`],
    ['a leading CR', `${ch(13)}victim@evil.com`],
    ['a trailing NUL', `victim@evil.com${ch(0)}`],
    ['a non-breaking-space-padded address', `${NBSP}bob@example.com`],
  ])('rejects %s', async (_label, value) => {
    expect(await validate(value)).toBe(false)
  })

  it.each([
    ['a plain address', 'bob@example.com'],
    ['an ASCII-space-padded address', '  bob@example.com  '],
  ])('accepts %s', async (_label, value) => {
    expect(await validate(value)).toBe(true)
  })
})
