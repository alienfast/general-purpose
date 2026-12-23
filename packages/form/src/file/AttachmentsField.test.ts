import { describe, expect, it } from 'vitest'
import { toAttachmentItem, toSubmittedUpload } from './AttachmentsField.tsx'

const persisted = {
  attachment: { filename: 'report.pdf', url: 'https://example.com/report.pdf' },
  id: 1,
}

describe('toAttachmentItem', () => {
  it('wraps a persisted file, using the url as its id', () => {
    expect(
      toAttachmentItem({ filename: 'report.pdf', url: 'https://example.com/report.pdf' }),
    ).toEqual({
      attachment: { filename: 'report.pdf', url: 'https://example.com/report.pdf' },
      id: 'https://example.com/report.pdf',
    })
  })

  it.each([null, undefined])('maps %s to undefined', (file) => {
    expect(toAttachmentItem(file)).toBeUndefined()
  })
})

describe('toSubmittedUpload', () => {
  it('clears the server file for a deleted field (null)', () => {
    expect(toSubmittedUpload(null)).toBeNull()
  })

  it('omits a field that never held a file (undefined), so the server keeps what it has', () => {
    expect(toSubmittedUpload(undefined)).toBeUndefined()
  })

  it('uploads a new File', () => {
    const file = new File(['a'], 'new.pdf')
    expect(toSubmittedUpload(file)).toBe(file)
  })

  it('omits an unchanged persisted item', () => {
    expect(toSubmittedUpload(persisted)).toBeUndefined()
  })
})
