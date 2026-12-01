import Database from 'better-sqlite3-multiple-ciphers'
import { describe, expect, it } from 'vitest'
import { lock, setSession } from './session'

describe('session', () => {
  it('closes the previous connection and wipes its key when replaced', () => {
    const first = new Database(':memory:')
    const firstKey = Buffer.alloc(32, 1)
    setSession(first, firstKey)
    setSession(new Database(':memory:'), Buffer.alloc(32, 2))
    expect(first.open).toBe(false)
    expect(firstKey.every((b) => b === 0)).toBe(true)
    lock()
  })
})
