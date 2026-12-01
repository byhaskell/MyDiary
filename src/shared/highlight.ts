export const HIGHLIGHTS = {
  yellow: '#FFF176',
  cyan: '#80DEEA',
  green: '#A5D6A7',
  magenta: '#F8BBD0',
} as const

export type HighlightName = keyof typeof HIGHLIGHTS

export const HIGHLIGHT_NAMES = Object.keys(HIGHLIGHTS) as HighlightName[]

// Word's own highlight colours; pasted text is matched against these.
const WORD: Record<HighlightName, RGB> = {
  yellow: [255, 255, 0],
  cyan: [0, 255, 255],
  green: [0, 255, 0],
  magenta: [255, 0, 255],
}

type RGB = [number, number, number]

const NAMED: Record<string, RGB> = {
  yellow: [255, 255, 0],
  aqua: [0, 255, 255],
  cyan: [0, 255, 255],
  lime: [0, 255, 0],
  green: [0, 128, 0],
  fuchsia: [255, 0, 255],
  magenta: [255, 0, 255],
  pink: [255, 192, 203],
  red: [255, 0, 0],
  blue: [0, 0, 255],
  teal: [0, 128, 128],
  olive: [128, 128, 0],
  white: [255, 255, 255],
}

function parseColor(css: string): RGB | null {
  const value = css.trim().toLowerCase()
  if (NAMED[value]) return NAMED[value]
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/)
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1]
    return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as RGB
  }
  const rgb = value.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/)
  if (rgb) {
    if (rgb[4] !== undefined && Number(rgb[4]) === 0) return null
    return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
  }
  return null
}

export function nearestHighlight(css: string): HighlightName | null {
  const color = parseColor(css)
  if (!color || Math.min(...color) >= 240) return null
  let best: HighlightName = 'yellow'
  let bestDistance = Number.POSITIVE_INFINITY
  for (const name of HIGHLIGHT_NAMES) {
    const distance = WORD[name].reduce((sum, c, i) => sum + (c - color[i]) ** 2, 0)
    if (distance < bestDistance) {
      best = name
      bestDistance = distance
    }
  }
  return best
}
