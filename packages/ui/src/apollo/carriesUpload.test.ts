// @vitest-environment jsdom

import { describe, expect, it } from 'vitest'
import { carriesUpload } from './carriesUpload.ts'

const file = () => new File(['x'], 'x.txt', { type: 'text/plain' })

describe('carriesUpload', () => {
  it.each([
    ['a File at the top level', file()],
    ['a Blob at the top level', new Blob(['x'])],
    ['a File inside an array', [file()]],
    ['a File nested in an input object', { input: { doc: file() } }],
    ['a File among other keys', { id: '1', logo: file(), note: null }],
    ['an array of Files under a key', { documents: [file(), file()] }],
  ])('is true for %s', (_name, variables) => {
    expect(carriesUpload(variables)).toBe(true)
  })

  it.each([
    ['empty, null and undefined values', { cleared: null, id: '1', logo: undefined }],
    ['nested strings', { input: { name: 'x', tags: ['a', 'b'] } }],
    ['an empty array', { documents: [] }],
    ['undefined', undefined],
  ])('is false for %s', (_name, variables) => {
    expect(carriesUpload(variables)).toBe(false)
  })
})
