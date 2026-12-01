import { describe, expect, it } from 'vitest'
import { docxToHtml } from './docxImport'
import { buildDocx } from './export/docx'

const JPEG =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='

describe('docxToHtml', () => {
  it('keeps text, highlights, emoji and images from a Word file', async () => {
    const docx = await buildDocx({
      name: 'Ірина',
      columns: 3,
      font: 'script',
      entries: [
        {
          date: '2026-12-01',
          content: {
            type: 'doc',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: '00:20 привіт',
                    marks: [{ type: 'highlight', attrs: { color: 'yellow' } }],
                  },
                  { type: 'text', text: ' 😘', marks: [{ type: 'bold' }] },
                ],
              },
              { type: 'image', attrs: { src: JPEG, size: 50, width: 10, height: 10 } },
            ],
          },
        },
      ],
    })
    const html = await docxToHtml(docx)
    expect(html).toContain('<mark class="hl-yellow">00:20 привіт</mark>')
    expect(html).toContain('😘')
    expect(html).toMatch(/<img src="data:image\/jpeg;base64,/)
    expect(html).toContain('<p><strong>01.12.2026</strong></p>')
  })
})
