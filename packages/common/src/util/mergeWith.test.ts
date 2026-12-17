import { describe, expect, it } from 'vitest'

import { mergeWith, nonNullMerger } from './mergeWith.ts'

const _AddressSchemaDefault = {
  address1: '',
  address2: '',
  category: '',
  city: '',
  countryCode: 'US',
  fullName: '',
  postalCode: '',
  stateCode: '',
}

const ContactSchemaDefault = {
  // addresses: { edges: [] },
  email: '',
  firstName: '',
  homePhone: '',
  lastName: '',
  mobilePhone: '',
  workPhone: '',
}
const ContactFixture: any = {
  __dataID__: 'QWY6OlBlcnNvbi0x',
  addresses: {
    __dataID__: 'client:10942773192_first(10)',
    edges: [
      {
        __dataID__: 'client:client:10942773192:RWZmZWN0aXZlOjpBZGRyZXNzLTM=',
        node: {
          __dataID__: 'RWZmZWN0aXZlOjpBZGRyZXNzLTM=',
          address1: '123 Main St',
          address2: null,
          category: 'billing',
          city: 'Springfield',
          countryCode: 'US',
          fullName: null,
          id: 'RWZmZWN0aXZlOjpBZGRyZXNzLTM=',
          postalCode: '00000',
          stateCode: 'NY',
        },
      },
    ],
  },
  email: 'pat.doe@example.com',
  firstName: 'Pat',
  // homePhone: null,
  id: 'QWY6OlBlcnNvbi0x',
  lastName: 'Doe',
  mobilePhone: '+12125550123',
  // workPhone: null,
  policies: { edit: true },
}

describe('mergeWith', () => {
  it.concurrent('should perform a simple mergeWith nonNullMerger', () => {
    const result = mergeWith([ContactSchemaDefault, ContactFixture], nonNullMerger)
    expect(result).toEqual({
      __dataID__: 'QWY6OlBlcnNvbi0x',
      addresses: {
        __dataID__: 'client:10942773192_first(10)',
        edges: [
          {
            __dataID__: 'client:client:10942773192:RWZmZWN0aXZlOjpBZGRyZXNzLTM=',
            node: {
              __dataID__: 'RWZmZWN0aXZlOjpBZGRyZXNzLTM=',
              address1: '123 Main St',
              address2: null,
              category: 'billing',
              city: 'Springfield',
              countryCode: 'US',
              fullName: null,
              id: 'RWZmZWN0aXZlOjpBZGRyZXNzLTM=',
              postalCode: '00000',
              stateCode: 'NY',
            },
          },
        ],
      },
      email: 'pat.doe@example.com',
      firstName: 'Pat',
      homePhone: '',
      id: 'QWY6OlBlcnNvbi0x',
      lastName: 'Doe',
      mobilePhone: '+12125550123',
      policies: { edit: true },
      workPhone: '',
    })
  })

  it.concurrent('should perform a simple mergeWith (multiple instances) using nonNullMerger', () => {
    const result = mergeWith(
      [ContactSchemaDefault, ContactFixture, { firstName: 'Alex' }, { lastName: 'Roe' }],
      nonNullMerger,
    )
    expect(result).toEqual({
      __dataID__: 'QWY6OlBlcnNvbi0x',
      addresses: {
        __dataID__: 'client:10942773192_first(10)',
        edges: [
          {
            __dataID__: 'client:client:10942773192:RWZmZWN0aXZlOjpBZGRyZXNzLTM=',
            node: {
              __dataID__: 'RWZmZWN0aXZlOjpBZGRyZXNzLTM=',
              address1: '123 Main St',
              address2: null,
              category: 'billing',
              city: 'Springfield',
              countryCode: 'US',
              fullName: null,
              id: 'RWZmZWN0aXZlOjpBZGRyZXNzLTM=',
              postalCode: '00000',
              stateCode: 'NY',
            },
          },
        ],
      },
      email: 'pat.doe@example.com',
      firstName: 'Alex',
      homePhone: '',
      id: 'QWY6OlBlcnNvbi0x',
      lastName: 'Roe',
      mobilePhone: '+12125550123',
      policies: { edit: true },
      workPhone: '',
    })
  })
})
