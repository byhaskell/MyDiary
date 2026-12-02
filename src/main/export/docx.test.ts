import { strFromU8, unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import type { EntryRow } from '../../shared/types'
import { buildDocx } from './docx'

// 1x1 white JPEG
const JPEG =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='

const entries: EntryRow[] = [
  {
    date: '2026-11-30',
    content: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: '00:20 Привіт ',
              marks: [{ type: 'highlight', attrs: { color: 'yellow' } }],
            },
            { type: 'text', text: '😘❤️' },
            {
              type: 'text',
              text: 'шрифт з Word',
              marks: [
                { type: 'textStyle', attrs: { fontFamily: 'Times New Roman', fontSize: '15pt' } },
              ],
            },
          ],
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'пункт' }] }],
            },
          ],
        },
      ],
    },
  },
  {
    date: '2026-12-01',
    content: {
      type: 'doc',
      content: [{ type: 'image', attrs: { src: JPEG, size: 50, width: 800, height: 600 } }],
    },
  },
]

const unpack = async (font: 'script' | 'book', columns: 1 | 3) => {
  const files = unzipSync(
    new Uint8Array(await buildDocx({ name: 'Ірина', entries, columns, font })),
  )
  return {
    files,
    document: strFromU8(files['word/document.xml']),
    styles: strFromU8(files['word/styles.xml']),
  }
}

describe('buildDocx', () => {
  it('lays days out in three columns on A4 like her docx', async () => {
    const { document } = await unpack('script', 3)
    expect(document).toMatch(/<w:cols[^>]*w:num="3"/)
    expect(document).toMatch(/<w:pgSz[^>]*w:w="11906"[^>]*w:h="16838"/)
    expect(document).toMatch(/<w:pgMar[^>]*w:left="1701"/)
  })

  it('starts a new section per day plus the cover', async () => {
    const { document } = await unpack('script', 3)
    expect(document.match(/<w:sectPr/g)).toHaveLength(entries.length + 1)
    expect(document).toContain('01.12.2026')
  })

  it('keeps highlight colours', async () => {
    const { document } = await unpack('script', 3)
    expect(document).toContain('<w:highlight w:val="yellow"/>')
  })

  it('puts emoji into Segoe UI Emoji runs', async () => {
    const { document } = await unpack('script', 3)
    expect(document).toMatch(/<w:r>(?:(?!<\/w:r>).)*Segoe UI Emoji(?:(?!<\/w:r>).)*😘/s)
  })

  it('uses Monotype Corsiva for the handwritten font and Georgia for the book font', async () => {
    expect((await unpack('script', 3)).styles).toContain('Monotype Corsiva')
    expect((await unpack('book', 1)).styles).toContain('Georgia')
  })

  it('keeps fonts and sizes pasted from Word', async () => {
    const { document } = await unpack('script', 3)
    expect(document).toMatch(
      /<w:r>(?:(?!<\/w:r>).)*Times New Roman(?:(?!<\/w:r>).)*<w:sz w:val="30"\/>(?:(?!<\/w:r>).)*шрифт з Word/s,
    )
  })

  it('embeds images', async () => {
    const { files } = await unpack('script', 1)
    expect(Object.keys(files).some((f) => f.startsWith('word/media/'))).toBe(true)
  })

  it('uses a single column when asked', async () => {
    const { document } = await unpack('book', 1)
    expect(document).not.toMatch(/<w:cols[^>]*w:num="3"/)
  })
})

describe('buildDocx for one shared day', () => {
  it('has a single section and no cover', async () => {
    const files = unzipSync(
      new Uint8Array(
        await buildDocx({
          name: 'Ірина',
          entries: entries.slice(0, 1),
          columns: 1,
          font: 'book',
          cover: false,
        }),
      ),
    )
    const document = strFromU8(files['word/document.xml'])
    expect(document.match(/<w:sectPr/g)).toHaveLength(1)
    expect(document).not.toContain('Ірина')
    expect(document).toContain('30.11.2026')
  })
})
