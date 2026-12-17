import { AsYouType, parsePhoneNumberWithError } from 'libphonenumber-js'
import { describe, expect, it } from 'vitest'

describe('libphonenumber', () => {
  const numbersWithExtensions = [
    '+12125550123;1234',
    '1 (212) 555-0123 ext. 1234.',
    '+12125550123 ext. 1234.',
  ]
  numbersWithExtensions.forEach((str) => {
    it.concurrent(`parses number and extension from ${str}`, () => {
      const phoneNumber = parsePhoneNumberWithError(str, 'US')
      expect(phoneNumber.number).toStrictEqual('+12125550123')
      expect(phoneNumber.nationalNumber).toStrictEqual('2125550123')
      expect(phoneNumber.ext).toStrictEqual('1234')
      expect(phoneNumber.country).toStrictEqual('US')
      expect(phoneNumber.countryCallingCode).toStrictEqual('1')
    })
  })

  it.concurrent('behaves as you type', () => {
    expect(new AsYouType('US').input('12125550123')).toStrictEqual('1 (212) 555-0123')
    // unexpected based on our input
    expect(new AsYouType('US').input('+12125550123')).toStrictEqual('+1 212 555 0123')
    expect(new AsYouType('US').input('2125550123')).toStrictEqual('(212) 555-0123')
  })
})
