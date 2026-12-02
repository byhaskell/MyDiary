import { describe, expect, it } from 'vitest'
import type { DocJson, EntryRow } from '../../shared/types'
import { buildExportHtml, docToHtml, pluralEntries, shareFileName } from './html'

const para = (text: string, marks?: { type: string; attrs?: Record<string, unknown> }[]) => ({
  type: 'paragraph',
  content: [{ type: 'text', text, ...(marks ? { marks } : {}) }],
})

describe('docToHtml', () => {
  it('escapes html in text', () => {
    const doc: DocJson = { type: 'doc', content: [para('<b>&"</b>')] }
    expect(docToHtml(doc)).toBe('<p>&lt;b&gt;&amp;&quot;&lt;/b&gt;</p>')
  })

  it('renders marks, highlight colour and alignment', () => {
    const doc: DocJson = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          attrs: { textAlign: 'center' },
          content: [
            { type: 'text', text: 'a', marks: [{ type: 'bold' }, { type: 'italic' }] },
            { type: 'text', text: 'b', marks: [{ type: 'highlight', attrs: { color: 'cyan' } }] },
          ],
        },
      ],
    }
    expect(docToHtml(doc)).toBe(
      '<p style="text-align:center"><em><strong>a</strong></em><mark data-color="cyan">b</mark></p>',
    )
  })

  it('renders Word fonts with the diary font as fallback, and sizes', () => {
    const doc: DocJson = {
      type: 'doc',
      content: [
        para('a', [
          { type: 'textStyle', attrs: { fontFamily: 'Times New Roman', fontSize: '14pt' } },
        ]),
      ],
    }
    expect(docToHtml(doc)).toBe(
      '<p><span style="font-family:&quot;Times New Roman&quot;, var(--diary-font);font-size:14pt">a</span></p>',
    )
  })

  it('renders headings, lists, quotes, breaks and images', () => {
    const doc: DocJson = {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'H' }] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [para('x')] }] },
        { type: 'orderedList', content: [{ type: 'listItem', content: [para('y')] }] },
        { type: 'blockquote', content: [para('q')] },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: '1' },
            { type: 'hardBreak' },
            { type: 'text', text: '2' },
          ],
        },
        { type: 'image', attrs: { src: 'data:image/jpeg;base64,AA"', size: 25 } },
      ],
    }
    expect(docToHtml(doc)).toBe(
      '<h2>H</h2><ul><li><p>x</p></li></ul><ol><li><p>y</p></li></ol>' +
        '<blockquote><p>q</p></blockquote><p>1<br>2</p>' +
        '<img src="data:image/jpeg;base64,AA&quot;" data-size="25" alt="">',
    )
  })
})

describe('pluralEntries', () => {
  it.each([
    [1, '1 запис'],
    [3, '3 записи'],
    [11, '11 записів'],
    [15, '15 записів'],
    [21, '21 запис'],
    [22, '22 записи'],
  ])('%i → %s', (n, text) => {
    expect(pluralEntries(n)).toBe(text)
  })
})

describe('buildExportHtml', () => {
  const entries: EntryRow[] = [
    { date: '2026-11-30', content: { type: 'doc', content: [para('перший')] } },
    { date: '2026-12-01', content: { type: 'doc', content: [para('другий')] } },
  ]
  const html = buildExportHtml({ name: 'Ірина <3', entries, columns: 3, font: 'script' })

  it('has a cover with name, period and count', () => {
    expect(html).toContain('Ірина &lt;3')
    expect(html).toContain('30.11.2026 – 01.12.2026')
    expect(html).toContain('2 записи')
  })

  it('puts each day in its own section with date and weekday', () => {
    expect(html.match(/<section class="export-day cols-3">/g)).toHaveLength(2)
    expect(html).toContain('01.12.2026')
    expect(html).toContain('вівторок')
  })

  it('applies the diary font', () => {
    expect(html).toContain('class="export font-script"')
  })
})

describe('sharing a single day', () => {
  const day: EntryRow = {
    date: '2026-12-01',
    content: { type: 'doc', content: [para('сьогодні')] },
  }

  it('has no cover page', () => {
    const html = buildExportHtml({
      name: 'Ірина',
      entries: [day],
      columns: 1,
      font: 'book',
      cover: false,
    })
    expect(html).not.toContain('class="cover"')
    expect(html).toContain('01.12.2026')
    expect(html).toContain('сьогодні')
  })

  it('is marked for the single-page share layout', () => {
    const html = buildExportHtml({
      name: 'Ірина',
      entries: [day],
      columns: 1,
      font: 'book',
      cover: false,
    })
    expect(html).toContain('class="export share font-book"')
  })
})

describe('shareFileName', () => {
  it.each([
    ['pdf', 'Тайнопис 01.12.2026.pdf'],
    ['docx', 'Тайнопис 01.12.2026.docx'],
    ['png', 'Тайнопис 01.12.2026.png'],
  ] as const)('%s', (format, name) => {
    expect(shareFileName('2026-12-01', format)).toBe(name)
  })
})
