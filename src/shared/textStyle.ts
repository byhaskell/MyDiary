export type TextStyleAttrs = { fontFamily?: unknown; fontSize?: unknown }

const SIZE = /^(\d+(?:\.\d+)?)(pt|px)$/

export function fontName(cssFamily: string): string | null {
  return cssFamily.split(',')[0].replace(/["']/g, '').trim() || null
}

export function fontSize(cssSize: string): string | null {
  return SIZE.test(cssSize) ? cssSize : null
}

// A font that is not installed here falls back to the diary font, not to the browser default.
export function textStyleCss({ fontFamily, fontSize }: TextStyleAttrs): string {
  return [
    fontFamily ? `font-family:"${fontFamily}", var(--diary-font)` : '',
    fontSize ? `font-size:${fontSize}` : '',
  ]
    .filter(Boolean)
    .join(';')
}

export function halfPoints(cssSize: unknown): number | undefined {
  const m = String(cssSize).match(SIZE)
  if (!m) return undefined
  const pt = m[2] === 'px' ? Number(m[1]) * 0.75 : Number(m[1])
  return Math.round(pt * 2)
}
