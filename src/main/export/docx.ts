import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  type ISectionOptions,
  LevelFormat,
  Packer,
  Paragraph,
  SectionType,
  TextRun,
  VerticalAlignSection,
} from 'docx'
import { formatExportDate, weekdayName } from '../../shared/dates'
import { halfPoints } from '../../shared/textStyle'
import type { DocMark, DocNode } from '../../shared/types'
import { type ExportInput, pluralEntries } from './html'

// Page geometry copied from her docx (twips).
const PAGE = {
  size: { width: 11906, height: 16838 },
  margin: { top: 1134, right: 850, bottom: 1134, left: 1701 },
}
const COLUMN_SPACE = 708
const TEXT_WIDTH_CM = 16.5
const COLUMN_GAP_CM = 1.25
const PX_PER_CM = 96 / 2.54

const FONTS = { script: 'Monotype Corsiva', book: 'Georgia' } as const
const EMOJI_FONT = 'Segoe UI Emoji'
const EMOJI = /(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*️?)/u

const HEADINGS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3]
const ALIGN = { center: AlignmentType.CENTER, right: AlignmentType.RIGHT } as const

type Ctx = {
  columnWidthPx: number
  italics?: boolean
  quote?: boolean
  list?: { reference: string; level: number; instance: number }
  nextListInstance: () => number
}

function textRuns(node: DocNode, ctx: Ctx): TextRun[] {
  const has = (type: string): DocMark | undefined => node.marks?.find((m) => m.type === type)
  const highlight = has('highlight')?.attrs?.color as 'yellow' | 'cyan' | 'green' | 'magenta'
  const style = has('textStyle')?.attrs
  const base = {
    font: style?.fontFamily ? String(style.fontFamily) : undefined,
    size: halfPoints(style?.fontSize),
    bold: Boolean(has('bold')),
    italics: Boolean(has('italic')) || ctx.italics,
    underline: has('underline') ? {} : undefined,
    strike: Boolean(has('strike')),
    highlight,
  }
  return (node.text ?? '')
    .split(EMOJI)
    .filter(Boolean)
    .map((part) =>
      EMOJI.test(part)
        ? new TextRun({ ...base, text: part, font: EMOJI_FONT })
        : new TextRun({ ...base, text: part }),
    )
}

function inlineRuns(nodes: DocNode[] | undefined, ctx: Ctx): (TextRun | ImageRun)[] {
  return (nodes ?? []).flatMap((n) =>
    n.type === 'hardBreak' ? [new TextRun({ break: 1 })] : textRuns(n, ctx),
  )
}

function imageParagraph(node: DocNode, ctx: Ctx): Paragraph | null {
  const src = String(node.attrs?.src ?? '')
  const match = src.match(/^data:image\/(jpeg|jpg|png|gif|bmp);base64,(.+)$/)
  if (!match) return null
  const width = Math.round((ctx.columnWidthPx * (Number(node.attrs?.size) || 50)) / 100)
  const ratio = Number(node.attrs?.height) / Number(node.attrs?.width) || 0.75
  return new Paragraph({
    children: [
      new ImageRun({
        type: match[1] === 'jpeg' ? 'jpg' : (match[1] as 'jpg' | 'png' | 'gif' | 'bmp'),
        data: Buffer.from(match[2], 'base64'),
        transformation: { width, height: Math.round(width * ratio) },
      }),
    ],
  })
}

function blockParagraphs(node: DocNode, ctx: Ctx): Paragraph[] {
  const align = ALIGN[node.attrs?.textAlign as keyof typeof ALIGN]
  const quote = ctx.quote
    ? {
        indent: { left: 360 },
        border: { left: { style: BorderStyle.SINGLE, size: 12, color: '2F6B55', space: 8 } },
      }
    : {}
  switch (node.type) {
    case 'paragraph':
      return [
        new Paragraph({
          children: inlineRuns(node.content, ctx),
          alignment: align,
          numbering: ctx.list,
          ...quote,
        }),
      ]
    case 'heading':
      return [
        new Paragraph({
          heading: HEADINGS[(Number(node.attrs?.level) || 1) - 1],
          children: inlineRuns(node.content, ctx),
          alignment: align,
        }),
      ]
    case 'bulletList':
    case 'orderedList': {
      const level = ctx.list ? ctx.list.level + 1 : 0
      const list = {
        reference: node.type === 'bulletList' ? 'bullet' : 'decimal',
        level,
        instance: node.type === 'orderedList' ? ctx.nextListInstance() : 0,
      }
      return (node.content ?? []).flatMap((item) =>
        (item.content ?? []).flatMap((child) => blockParagraphs(child, { ...ctx, list })),
      )
    }
    case 'blockquote':
      return (node.content ?? []).flatMap((child) =>
        blockParagraphs(child, { ...ctx, italics: true, quote: true }),
      )
    case 'image': {
      const p = imageParagraph(node, ctx)
      return p ? [p] : []
    }
    default:
      return []
  }
}

function coverSection(input: ExportInput): ISectionOptions {
  const first = formatExportDate(input.entries[0].date)
  const last = formatExportDate(input.entries[input.entries.length - 1].date)
  return {
    properties: { page: PAGE, verticalAlign: VerticalAlignSection.CENTER },
    children: [
      new Paragraph({ children: [new TextRun({ text: 'Тайнопис', color: '777777' })] }),
      new Paragraph({
        spacing: { before: 120, after: 240 },
        children: [new TextRun({ text: input.name, size: 72 })],
      }),
      new Paragraph({
        children: [new TextRun({ text: first === last ? first : `${first} – ${last}` })],
      }),
      new Paragraph({
        children: [new TextRun({ text: pluralEntries(input.entries.length), color: '777777' })],
      }),
    ],
  }
}

export async function buildDocx(input: ExportInput): Promise<Buffer> {
  const columnWidthPx =
    (input.columns === 3 ? (TEXT_WIDTH_CM - 2 * COLUMN_GAP_CM) / 3 : TEXT_WIDTH_CM) * PX_PER_CM
  let listInstance = 0
  const nextListInstance = (): number => ++listInstance

  const daySections: ISectionOptions[] = input.entries.map((entry) => ({
    properties: {
      type: SectionType.NEXT_PAGE,
      page: PAGE,
      column: { count: input.columns, space: COLUMN_SPACE },
    },
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: formatExportDate(entry.date), bold: true })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 160 },
        children: [new TextRun({ text: weekdayName(entry.date), color: '666666' })],
      }),
      ...(entry.content.content ?? []).flatMap((node) =>
        blockParagraphs(node, { columnWidthPx, nextListInstance }),
      ),
    ],
  }))

  const font = FONTS[input.font]
  const heading = (size: number) => ({
    run: { font, size, bold: true },
    paragraph: { spacing: { before: 200, after: 80 }, keepNext: true },
  })

  const doc = new Document({
    creator: input.name,
    title: 'Тайнопис',
    styles: {
      default: {
        document: { run: { font, size: 28 }, paragraph: { spacing: { after: 0 } } },
        heading1: heading(36),
        heading2: heading(32),
        heading3: heading(30),
      },
    },
    numbering: {
      config: [
        {
          reference: 'bullet',
          levels: [0, 1, 2].map((level) => ({
            level,
            format: LevelFormat.BULLET,
            text: '•',
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 360 * (level + 1), hanging: 260 } } },
          })),
        },
        {
          reference: 'decimal',
          levels: [0, 1, 2].map((level) => ({
            level,
            format: LevelFormat.DECIMAL,
            text: `%${level + 1}.`,
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 360 * (level + 1), hanging: 300 } } },
          })),
        },
      ],
    },
    sections: input.cover === false ? daySections : [coverSection(input), ...daySections],
  })
  return Packer.toBuffer(doc)
}
