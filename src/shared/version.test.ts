import { describe, expect, it } from 'vitest'
import { isNewerVersion } from './version'

describe('isNewerVersion', () => {
  it.each([
    ['v0.2.0', '0.1.0', true],
    ['0.10.0', '0.9.3', true],
    ['1.0.0', '0.99.99', true],
    ['v0.1.0', '0.1.0', false],
    ['0.1.0', '0.2.0', false],
    ['garbage', '0.1.0', false],
  ])('%s newer than %s → %s', (latest, current, expected) => {
    expect(isNewerVersion(latest, current)).toBe(expected)
  })
})
