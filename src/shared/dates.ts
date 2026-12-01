export const MONTHS_NOMINATIVE = [
  'Січень',
  'Лютий',
  'Березень',
  'Квітень',
  'Травень',
  'Червень',
  'Липень',
  'Серпень',
  'Вересень',
  'Жовтень',
  'Листопад',
  'Грудень',
]

const MONTHS_GENITIVE = [
  'січня',
  'лютого',
  'березня',
  'квітня',
  'травня',
  'червня',
  'липня',
  'серпня',
  'вересня',
  'жовтня',
  'листопада',
  'грудня',
]

const WEEKDAYS = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', "п'ятниця", 'субота']

const pad = (n: number): string => String(n).padStart(2, '0')

export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function monthKey(key: string): string {
  return key.slice(0, 7)
}

export function weekdayName(key: string): string {
  return WEEKDAYS[parseDateKey(key).getDay()]
}

export function formatDayTitle(key: string): { day: string; rest: string } {
  const d = parseDateKey(key)
  return {
    day: String(d.getDate()),
    rest: `${MONTHS_GENITIVE[d.getMonth()]} ${d.getFullYear()}, ${WEEKDAYS[d.getDay()]}`,
  }
}

export function formatExportDate(key: string): string {
  const [y, m, d] = key.split('-')
  return `${d}.${m}.${y}`
}
