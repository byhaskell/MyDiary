// @vitest-environment jsdom
import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it } from 'vitest'
import type { DocJson } from '../../../shared/types'
import { diaryExtensions } from './extensions'

let editor: Editor | null = null

const parse = (html: string) => {
  editor = new Editor({ extensions: diaryExtensions, content: html })
  return editor.getJSON() as DocJson
}

afterEach(() => {
  editor?.destroy()
  editor = null
})

describe('diaryExtensions', () => {
  it('turns Word highlight spans into highlight marks', () => {
    const json = parse(
      '<p><span style="background:yellow;mso-highlight:yellow">00:20 Привіт</span></p>',
    )
    const text = json.content?.[0].content?.[0]
    expect(text?.text).toBe('00:20 Привіт')
    expect(text?.marks).toEqual([{ type: 'highlight', attrs: { color: 'yellow' } }])
  })

  it('maps Word aqua highlight to cyan', () => {
    const json = parse('<p><span style="background:aqua;mso-highlight:aqua">x</span></p>')
    expect(json.content?.[0].content?.[0].marks).toEqual([
      { type: 'highlight', attrs: { color: 'cyan' } },
    ])
  })

  it('drops Word fonts and sizes', () => {
    const json = parse(
      `<p><span style="font-family:'Monotype Corsiva';font-size:14pt">рядок</span></p>`,
    )
    expect(json.content?.[0].content?.[0]).toEqual({ type: 'text', text: 'рядок' })
  })

  it('keeps emoji', () => {
    const json = parse('<p>😘❤️</p>')
    expect(json.content?.[0].content?.[0].text).toBe('😘❤️')
  })

  it('keeps image size and natural dimensions', () => {
    const json = parse(
      '<img src="data:image/jpeg;base64,AAAA" data-size="25" data-width="800" data-height="600">',
    )
    expect(json.content?.[0]).toMatchObject({
      type: 'image',
      attrs: { src: 'data:image/jpeg;base64,AAAA', size: 25, width: 800, height: 600 },
    })
  })
})
