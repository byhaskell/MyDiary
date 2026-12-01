import { describe, expect, it } from 'vitest'
import { isEmptyDoc } from './doc'

describe('isEmptyDoc', () => {
  it('treats null and empty paragraphs as empty', () => {
    expect(isEmptyDoc(null)).toBe(true)
    expect(isEmptyDoc({ type: 'doc', content: [{ type: 'paragraph' }] })).toBe(true)
  })

  it('treats whitespace-only text as empty', () => {
    expect(
      isEmptyDoc({
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: '  \n ' }] }],
      }),
    ).toBe(true)
  })

  it('keeps a doc that holds only an image', () => {
    expect(
      isEmptyDoc({ type: 'doc', content: [{ type: 'image', attrs: { src: 'data:x' } }] }),
    ).toBe(false)
  })

  it('keeps a doc with text', () => {
    expect(
      isEmptyDoc({
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'день' }] }],
      }),
    ).toBe(false)
  })
})
