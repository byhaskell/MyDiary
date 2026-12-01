import mammoth from 'mammoth'
import type { HighlightName } from '../shared/highlight'

// Word has more highlight colours than the diary; map each to the closest one.
const WORD_HIGHLIGHTS: Record<string, HighlightName> = {
  yellow: 'yellow',
  darkYellow: 'yellow',
  cyan: 'cyan',
  darkCyan: 'cyan',
  blue: 'cyan',
  darkBlue: 'cyan',
  green: 'green',
  darkGreen: 'green',
  magenta: 'magenta',
  darkMagenta: 'magenta',
  red: 'magenta',
  darkRed: 'magenta',
}

const STYLE_MAP = [
  'u => u',
  'strike => s',
  ...Object.entries(WORD_HIGHLIGHTS).map(
    ([word, color]) => `highlight[color='${word}'] => mark.hl-${color}`,
  ),
]

export async function docxToHtml(buffer: Buffer): Promise<string> {
  const result = await mammoth.convertToHtml({ buffer }, { styleMap: STYLE_MAP })
  return result.value
}
