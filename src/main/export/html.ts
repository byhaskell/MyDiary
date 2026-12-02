import { formatExportDate, weekdayName } from '../../shared/dates'
import { textStyleCss } from '../../shared/textStyle'
import type {
  DiaryFont,
  DocJson,
  DocMark,
  DocNode,
  EntryRow,
  ExportColumns,
  ShareFormat,
} from '../../shared/types'

export type ExportInput = {
  name: string
  entries: EntryRow[]
  columns: ExportColumns
  font: DiaryFont
  // A shared single day has no cover page.
  cover?: boolean
}

export function shareFileName(date: string, format: ShareFormat): string {
  return `Тайнопис ${formatExportDate(date)}.${format}`
}

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function wrapMark(html: string, mark: DocMark): string {
  switch (mark.type) {
    case 'bold':
      return `<strong>${html}</strong>`
    case 'italic':
      return `<em>${html}</em>`
    case 'underline':
      return `<u>${html}</u>`
    case 'strike':
      return `<s>${html}</s>`
    case 'highlight':
      return `<mark data-color="${escapeHtml(String(mark.attrs?.color ?? 'yellow'))}">${html}</mark>`
    case 'textStyle':
      return `<span style="${escapeHtml(textStyleCss(mark.attrs ?? {}))}">${html}</span>`
    default:
      return html
  }
}

function alignStyle(node: DocNode): string {
  const align = node.attrs?.textAlign
  return align === 'center' || align === 'right' ? ` style="text-align:${align}"` : ''
}

function nodeToHtml(node: DocNode): string {
  const inner = (): string => (node.content ?? []).map(nodeToHtml).join('')
  switch (node.type) {
    case 'text':
      return (node.marks ?? []).reduce(wrapMark, escapeHtml(node.text ?? ''))
    case 'paragraph':
      return `<p${alignStyle(node)}>${inner()}</p>`
    case 'heading': {
      const level = Number(node.attrs?.level) || 1
      return `<h${level}${alignStyle(node)}>${inner()}</h${level}>`
    }
    case 'bulletList':
      return `<ul>${inner()}</ul>`
    case 'orderedList':
      return `<ol>${inner()}</ol>`
    case 'listItem':
      return `<li>${inner()}</li>`
    case 'blockquote':
      return `<blockquote>${inner()}</blockquote>`
    case 'hardBreak':
      return '<br>'
    case 'image':
      return `<img src="${escapeHtml(String(node.attrs?.src ?? ''))}" data-size="${Number(node.attrs?.size) || 50}" alt="">`
    default:
      return inner()
  }
}

export function docToHtml(doc: DocJson): string {
  return (doc.content ?? []).map(nodeToHtml).join('')
}

export function pluralEntries(n: number): string {
  const last = n % 10
  const lastTwo = n % 100
  if (last === 1 && lastTwo !== 11) return `${n} запис`
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${n} записи`
  return `${n} записів`
}

export function buildExportHtml({
  name,
  entries,
  columns,
  font,
  cover: withCover = true,
}: ExportInput): string {
  const first = formatExportDate(entries[0].date)
  const last = formatExportDate(entries[entries.length - 1].date)
  const cover = `<section class="cover">
<div class="kicker">Тайнопис</div>
<h1>${escapeHtml(name)}</h1>
<div class="rule"></div>
<div class="period">${first === last ? first : `${first} – ${last}`}</div>
<div class="kicker">${pluralEntries(entries.length)}</div>
</section>`
  const days = entries
    .map(
      (e) => `<section class="export-day cols-${columns}">
<header class="day-date"><strong>${formatExportDate(e.date)}</strong><span>${weekdayName(e.date)}</span></header>
<div class="diary-text">${docToHtml(e.content)}</div>
</section>`,
    )
    .join('\n')
  if (!withCover) return `<div class="export share font-${font}">${days}</div>`
  return `<div class="export font-${font}">${cover}\n${days}</div>`
}
