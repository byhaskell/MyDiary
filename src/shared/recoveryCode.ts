// Letters typed with the Ukrainian layout active, mapped to the Latin key they sit on.
const UA_LAYOUT: Record<string, string> = {
  й: 'Q',
  ц: 'W',
  у: 'E',
  к: 'R',
  е: 'T',
  н: 'Y',
  г: 'U',
  ш: 'I',
  щ: 'O',
  з: 'P',
  ф: 'A',
  і: 'S',
  в: 'D',
  а: 'F',
  п: 'G',
  р: 'H',
  о: 'J',
  л: 'K',
  д: 'L',
  я: 'Z',
  ч: 'X',
  с: 'C',
  м: 'V',
  и: 'B',
  т: 'N',
  ь: 'M',
}

export const RECOVERY_CODE_LENGTH = 24

export function normalizeRecoveryCode(code: string): string {
  return [...code.toLowerCase()]
    .map((c) => UA_LAYOUT[c] ?? c.toUpperCase())
    .join('')
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
}

export function hasCyrillic(text: string): boolean {
  return /[а-яіїєґ]/i.test(text)
}
