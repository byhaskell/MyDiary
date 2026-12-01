import type { EntryRow, ExportSelection } from '../../shared/types'

export function selectionBounds(sel: ExportSelection): { from: string; to: string } {
  if (sel.kind === 'range') {
    return sel.from <= sel.to ? { from: sel.from, to: sel.to } : { from: sel.to, to: sel.from }
  }
  const months = [...sel.months].sort()
  return { from: `${months[0]}-01`, to: `${months[months.length - 1]}-31` }
}

export function selectEntries(rows: EntryRow[], sel: ExportSelection): EntryRow[] {
  const keep =
    sel.kind === 'months'
      ? (r: EntryRow) => sel.months.includes(r.date.slice(0, 7))
      : (r: EntryRow) => {
          const { from, to } = selectionBounds(sel)
          return r.date >= from && r.date <= to
        }
  return rows.filter(keep).sort((a, b) => a.date.localeCompare(b.date))
}
