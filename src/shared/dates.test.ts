import { describe, expect, it } from 'vitest'
import {
  formatDayTitle,
  formatExportDate,
  monthKey,
  parseDateKey,
  toDateKey,
  weekdayName,
} from './dates'

describe('dates', () => {
  it('builds a date key from a local date', () => {
    expect(toDateKey(new Date(2026, 10, 28))).toBe('2026-11-28')
  })

  it('parses a date key back to the same local day', () => {
    expect(toDateKey(parseDateKey('2026-01-05'))).toBe('2026-01-05')
  })

  it('formats the day title in Ukrainian', () => {
    expect(formatDayTitle('2026-11-28')).toEqual({ day: '28', rest: 'листопада 2026, субота' })
  })

  it('formats the export date like her docx', () => {
    expect(formatExportDate('2026-12-01')).toBe('01.12.2026')
  })

  it('names the weekday', () => {
    expect(weekdayName('2026-12-01')).toBe('вівторок')
  })

  it('extracts the month key', () => {
    expect(monthKey('2026-12-01')).toBe('2026-12')
  })
})
