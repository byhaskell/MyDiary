import { generateJSON } from '@tiptap/core'
import { formatExportDate, toDateKey } from '../../../shared/dates'
import { isEmptyDoc } from '../../../shared/doc'
import type { DocJson } from '../../../shared/types'
import { diaryExtensions } from '../editor/extensions'
import { compressImage } from '../editor/images'
import { processPastedHtml } from '../editor/paste'
import { alreadyImported, appendDoc, dateFromFileName, splitByDates } from './docxImport'

export type ImportResult = {
  days: number
  appended: number
  skipped: number
  first: string | null
  last: string | null
  failedFiles: string[]
}

export async function importFiles(
  paths: string[],
  onProgress: (done: number, total: number) => void,
): Promise<ImportResult> {
  const today = toDateKey(new Date())
  const result: ImportResult = {
    days: 0,
    appended: 0,
    skipped: 0,
    first: null,
    last: null,
    failedFiles: [],
  }
  for (const [i, path] of paths.entries()) {
    const file = await window.diary.readDocxFile(path)
    const days = file.html
      ? splitByDates(today, file.html, dateFromFileName(file.name, file.modifiedYear, today))
      : []
    if (!days.length) result.failedFiles.push(file.name)
    for (const day of days) {
      const html = await processPastedHtml(day.html, {
        readFiles: async (urls) => urls.map(() => null),
        compress: (src) => compressImage(src),
      })
      const doc = generateJSON(html, diaryExtensions) as DocJson
      if (isEmptyDoc(doc)) continue
      const existing = await window.diary.getEntry(day.date)
      if (alreadyImported(existing, doc)) {
        result.skipped++
        continue
      }
      if (!isEmptyDoc(existing)) result.appended++
      await window.diary.saveEntry(day.date, appendDoc(existing, doc))
      result.days++
      if (!result.first || day.date < result.first) result.first = day.date
      if (!result.last || day.date > result.last) result.last = day.date
    }
    onProgress(i + 1, paths.length)
  }
  return result
}

export function importSummary(r: ImportResult): string {
  const parts = [`Перенесено днів: ${r.days}`]
  if (r.first && r.last) {
    const range =
      r.first === r.last
        ? formatExportDate(r.first)
        : `${formatExportDate(r.first)} – ${formatExportDate(r.last)}`
    parts[0] += ` (${range})`
  }
  if (r.appended) parts.push(`доповнено вже наявних: ${r.appended}`)
  if (r.skipped) parts.push(`уже були перенесені раніше: ${r.skipped}`)
  if (r.failedFiles.length) parts.push(`без дати або не прочитано: ${r.failedFiles.join(', ')}`)
  return `${parts.join('. ')}.`
}
