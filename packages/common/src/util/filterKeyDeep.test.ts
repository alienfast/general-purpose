import { cloneDeep } from 'lodash-es'
import { beforeEach, describe, expect, it } from 'vitest'

import { filterKeyDeep } from './filterKeyDeep.ts'

describe('filterKeyDeep', () => {
  let fixture: any

  beforeEach(() => {
    fixture = cloneDeep({
      __typename: 'Person',
      addresses: [
        {
          __typename: 'Address',
          address1: '123 Main St',
          address2: null,
          category: 'billing',
          city: 'Springfield',
          country: 'United States',
          countryCode: 'US',
          fullName: null,
          id: '22',
          postalCode: '00000',
          stateCode: 'NY',
        },
      ],
      email: 'pat.doe@example.com',
      firstName: 'Pat',
      homePhone: null,
      id: '1',
      lastName: 'Doe',
      mobilePhone: '+12125550123',
      policies: { edit: true },
      workPhone: null,
    }) // some tests are in-place, others are not
  })

  describe('deepCopy', () => {
    it.concurrent('should omit country, __typename and provide a new object', () => {
      expect(fixture.firstName).toBe('Pat')

      const result = filterKeyDeep(fixture, ['__typename', 'country'], false)
      expect(result).toEqual({
        addresses: [
          {
            address1: '123 Main St',
            address2: null,
            category: 'billing',
            city: 'Springfield',
            countryCode: 'US',
            fullName: null,
            id: '22',
            postalCode: '00000',
            stateCode: 'NY',
          },
        ],
        email: 'pat.doe@example.com',
        firstName: 'Pat',
        homePhone: null,
        id: '1',
        lastName: 'Doe',
        mobilePhone: '+12125550123',
        policies: { edit: true },
        workPhone: null,
      })
    })
  })

  describe('inPlace', () => {
    it.concurrent('should omit country, __typename', () => {
      const result = filterKeyDeep(fixture, ['__typename', 'country'])
      expect(result).toEqual({
        addresses: [
          {
            address1: '123 Main St',
            address2: null,
            category: 'billing',
            city: 'Springfield',
            countryCode: 'US',
            fullName: null,
            id: '22',
            postalCode: '00000',
            stateCode: 'NY',
          },
        ],
        email: 'pat.doe@example.com',
        firstName: 'Pat',
        homePhone: null,
        id: '1',
        lastName: 'Doe',
        mobilePhone: '+12125550123',
        policies: { edit: true },
        workPhone: null,
      })
    })
  })
})
