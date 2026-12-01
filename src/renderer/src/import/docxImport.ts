import { isEmptyDoc } from '../../../shared/doc'
import type { DocJson } from '../../../shared/types'

// Her files start each day with a paragraph holding only the date, e.g. "01.12.2026".
const DATE_LINE = /^\s*(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})\s*$/
// File-name dates must close the name, so version numbers like "v2.1" earlier in it are ignored.
const FILE_DATE_ISO = /(?:^|[\s_-])(\d{4})[.\-_](\d{1,2})[.\-_](\d{1,2})$/
const FILE_DATE = /(?:^|[\s_-])(\d{1,2})[.\-_](\d{1,2})(?:[.\-_](\d{4}|\d{2}))?$/
const DAY_BREAK_TAGS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6'])

function toDateKey(day: number, month: number, year: number): string | null {
  const d = new Date(year, month - 1, day)
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

const fullYear = (y: string): number => (y.length === 2 ? 2000 + Number(y) : Number(y))

function pastDate(key: string | null, today: string): string | null {
  return key && key <= today ? key : null
}

export function dateFromFileName(name: string, fallbackYear: number, today: string): string | null {
  const base = name.replace(/\.[^.]+$/, '').trim()
  const iso = base.match(FILE_DATE_ISO)
  if (iso) return pastDate(toDateKey(Number(iso[3]), Number(iso[2]), Number(iso[1])), today)
  const m = base.match(FILE_DATE)
  if (!m) return null
  if (m[3]) return pastDate(toDateKey(Number(m[1]), Number(m[2]), fullYear(m[3])), today)
  // Without a year, a date "in the future" most likely belongs to last year.
  const thisYear = toDateKey(Number(m[1]), Number(m[2]), fallbackYear)
  if (!thisYear) return null
  return thisYear <= today ? thisYear : toDateKey(Number(m[1]), Number(m[2]), fallbackYear - 1)
}

function dateOfLine(el: Element, today: string): string | null {
  if (!DAY_BREAK_TAGS.has(el.tagName)) return null
  const m = el.textContent?.match(DATE_LINE)
  return m ? pastDate(toDateKey(Number(m[1]), Number(m[2]), fullYear(m[3])), today) : null
}

export function splitByDates(
  today: string,
  html: string,
  fallbackDate: string | null,
): { date: string; html: string }[] {
  const body = new DOMParser().parseFromString(html, 'text/html').body
  for (const mark of body.querySelectorAll('mark[class^="hl-"]')) {
    mark.setAttribute('data-color', mark.className.slice(3))
    mark.removeAttribute('class')
  }

  for (const p of body.querySelectorAll('p')) {
    if (!p.textContent?.trim() && p.querySelector('img'))
      p.replaceWith(...p.querySelectorAll('img'))
  }

  const days = new Map<string, string[]>()
  const beforeFirstDate: string[] = []
  let current = fallbackDate
  for (const el of body.children) {
    const date = dateOfLine(el, today)
    if (date) {
      current = date
      if (!days.has(date)) days.set(date, [])
      continue
    }
    if (current) {
      if (!days.has(current)) days.set(current, [])
      days.get(current)?.push(el.outerHTML)
    } else beforeFirstDate.push(el.outerHTML)
  }

  const first = days.values().next().value
  first?.unshift(...beforeFirstDate)
  return [...days].map(([date, parts]) => ({ date, html: parts.join('') }))
}

// Re-running an import (after an interruption or by mistake) must not append the same day twice.
export function alreadyImported(existing: DocJson | null, incoming: DocJson): boolean {
  const have = existing?.content ?? []
  const add = incoming.content ?? []
  if (!add.length || have.length < add.length) return false
  return JSON.stringify(have.slice(-add.length)) === JSON.stringify(add)
}

export function appendDoc(existing: DocJson | null, incoming: DocJson): DocJson {
  if (!existing || isEmptyDoc(existing)) return incoming
  return { type: 'doc', content: [...(existing.content ?? []), ...(incoming.content ?? [])] }
}
