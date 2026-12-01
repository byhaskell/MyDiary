import { describe, expect, it } from 'vitest'
import type { EntryRow } from '../../shared/types'
import { selectEntries, selectionBounds } from './select'

const row = (date: string): EntryRow => ({ date, content: { type: 'doc' } })
const rows = ['2026-12-01', '2026-09-15', '2026-10-31', '2026-11-01', '2026-10-01'].map(row)

describe('selectEntries', () => {
  it('keeps only chosen months and sorts by date', () => {
    const picked = selectEntries(rows, { kind: 'months', months: ['2026-11', '2026-10'] })
    expect(picked.map((r) => r.date)).toEqual(['2026-10-01', '2026-10-31', '2026-11-01'])
  })

  it('includes both ends of a range', () => {
    const picked = selectEntries(rows, { kind: 'range', from: '2026-10-31', to: '2026-12-01' })
    expect(picked.map((r) => r.date)).toEqual(['2026-10-31', '2026-11-01', '2026-12-01'])
  })

  it('returns nothing for a month without entries', () => {
    expect(selectEntries(rows, { kind: 'months', months: ['2026-08'] })).toEqual([])
  })

  it('returns nothing when no months are chosen', () => {
    expect(selectEntries(rows, { kind: 'months', months: [] })).toEqual([])
  })
})

describe('selectionBounds', () => {
  it('spans from the first to the last chosen month', () => {
    expect(selectionBounds({ kind: 'months', months: ['2026-11', '2026-02'] })).toEqual({
      from: '2026-02-01',
      to: '2026-11-31',
    })
  })

  it('orders a reversed range', () => {
    expect(selectionBounds({ kind: 'range', from: '2026-11-30', to: '2026-11-01' })).toEqual({
      from: '2026-11-01',
      to: '2026-11-30',
    })
  })
})
