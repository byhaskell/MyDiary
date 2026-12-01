// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { DocJson } from '../../../shared/types'
import { alreadyImported, appendDoc, dateFromFileName, splitByDates } from './docxImport'

const TODAY = '2026-12-02'

const para = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] })

describe('dateFromFileName', () => {
  it('reads day and month and takes the year from the file date', () => {
    expect(dateFromFileName('01.12.docx', 2026, TODAY)).toBe('2026-12-01')
  })

  it('reads a full date', () => {
    expect(dateFromFileName('7.3.2025.docx', 2026, TODAY)).toBe('2025-03-07')
    expect(dateFromFileName('щоденник 15-08-24.docx', 2026, TODAY)).toBe('2024-08-15')
  })

  it('reads ISO dates and ignores version numbers before the date', () => {
    expect(dateFromFileName('2025-12-01.docx', 2026, TODAY)).toBe('2025-12-01')
    expect(dateFromFileName('2025_12_01.docx', 2026, TODAY)).toBe('2025-12-01')
    expect(dateFromFileName('Записи v2.1 01.12.docx', 2026, TODAY)).toBe('2026-12-01')
  })

  it('moves a year-less date that would be in the future to the previous year', () => {
    expect(dateFromFileName('15.12.docx', 2026, TODAY)).toBe('2025-12-15')
  })

  it('rejects explicit future dates', () => {
    expect(dateFromFileName('15.12.2026.docx', 2026, TODAY)).toBeNull()
  })

  it('rejects names without a valid date', () => {
    expect(dateFromFileName('нотатки.docx', 2026, TODAY)).toBeNull()
    expect(dateFromFileName('45.13.docx', 2026, TODAY)).toBeNull()
  })
})

describe('splitByDates', () => {
  it('treats date headings and two-digit years as day breaks', () => {
    const days = splitByDates(
      TODAY,
      '<h2>01.12.2026</h2><p>a</p><p><strong>02.12.26</strong></p><p>b</p>',
      null,
    )
    expect(days.map((d) => d.date)).toEqual(['2026-12-01', '2026-12-02'])
  })

  it('does not break days on future dates written in the text', () => {
    const days = splitByDates(TODAY, '<p>01.12.2026</p><p>план</p><p>24.12.2026</p><p>ще</p>', null)
    expect(days).toHaveLength(1)
  })

  it('uses the date paragraph of her files and drops it from the text', () => {
    const days = splitByDates(
      TODAY,
      '<p><strong>01.12.2026</strong></p><p>Дописала я щоденник</p>',
      null,
    )
    expect(days).toHaveLength(1)
    expect(days[0].date).toBe('2026-12-01')
    expect(days[0].html).toBe('<p>Дописала я щоденник</p>')
  })

  it('splits a file that holds several days', () => {
    const days = splitByDates(
      TODAY,
      '<p>01.12.2026</p><p>перший</p><p><strong>02.12.2026</strong></p><p>другий</p>',
      null,
    )
    expect(days.map((d) => [d.date, d.html])).toEqual([
      ['2026-12-01', '<p>перший</p>'],
      ['2026-12-02', '<p>другий</p>'],
    ])
  })

  it('falls back to the file name date when the text has no date paragraph', () => {
    expect(splitByDates(TODAY, '<p>текст</p>', '2026-11-30')).toEqual([
      { date: '2026-11-30', html: '<p>текст</p>' },
    ])
  })

  it('returns nothing when no date can be found', () => {
    expect(splitByDates(TODAY, '<p>текст</p>', null)).toEqual([])
  })

  it('does not treat time stamps or dates inside sentences as day breaks', () => {
    const days = splitByDates(
      TODAY,
      '<p>01.12.2026</p><p>00:20 привіт</p><p>до 05.12.2026 встигнути</p>',
      null,
    )
    expect(days).toHaveLength(1)
  })

  it('turns Word highlight classes into editor highlight colours', () => {
    const days = splitByDates(
      TODAY,
      '<p>01.12.2026</p><p><mark class="hl-cyan">06:21 ранок</mark></p>',
      null,
    )
    expect(days[0].html).toBe('<p><mark data-color="cyan">06:21 ранок</mark></p>')
  })
})

describe('splitByDates images', () => {
  it('lifts images out of the paragraphs Word wraps them in', () => {
    const days = splitByDates(
      TODAY,
      '<p>01.12.2026</p><p><img src="data:image/jpeg;base64,AA"></p>',
      null,
    )
    expect(days[0].html).toBe('<img src="data:image/jpeg;base64,AA">')
  })
})

describe('alreadyImported', () => {
  it('recognises a day that already ends with the same imported content', () => {
    const incoming: DocJson = { type: 'doc', content: [para('з Word'), para('друге')] }
    const existing: DocJson = {
      type: 'doc',
      content: [para('своє'), para('з Word'), para('друге')],
    }
    expect(alreadyImported(existing, incoming)).toBe(true)
  })

  it('is false for new content or an empty day', () => {
    const incoming: DocJson = { type: 'doc', content: [para('нове')] }
    expect(alreadyImported({ type: 'doc', content: [para('своє')] }, incoming)).toBe(false)
    expect(alreadyImported(null, incoming)).toBe(false)
  })
})

describe('appendDoc', () => {
  it('appends imported content after what the day already has', () => {
    const existing: DocJson = { type: 'doc', content: [para('вже було')] }
    const incoming: DocJson = { type: 'doc', content: [para('з Word')] }
    expect(appendDoc(existing, incoming).content).toEqual([para('вже було'), para('з Word')])
  })

  it('uses the imported content when the day is empty', () => {
    const incoming: DocJson = { type: 'doc', content: [para('з Word')] }
    expect(appendDoc(null, incoming)).toEqual(incoming)
  })
})
