import { describe, expect, it } from 'vitest'
import { nearestHighlight } from './highlight'

describe('nearestHighlight', () => {
  it.each([
    ['yellow', 'yellow'],
    ['aqua', 'cyan'],
    ['cyan', 'cyan'],
    ['lime', 'green'],
    ['#ffff00', 'yellow'],
    ['#0ff', 'cyan'],
    ['rgb(0, 255, 255)', 'cyan'],
    ['fuchsia', 'magenta'],
    ['#FFF176', 'yellow'],
    ['#80DEEA', 'cyan'],
  ])('maps %s to %s', (css, expected) => {
    expect(nearestHighlight(css)).toBe(expected)
  })

  it.each(['transparent', 'none', 'windowtext', '', 'white', '#fff', 'rgba(255, 255, 0, 0)'])(
    'returns null for %s',
    (css) => {
      expect(nearestHighlight(css)).toBeNull()
    },
  )
})
