import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { DocJson } from '../shared/types'
import { createBackup, listBackups } from './backups'
import { getEntry, saveEntry } from './db'
import { openVerified } from './unlock'
import { createVault } from './vault'

const doc = (text: string): DocJson => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})

let dir: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'tainopys-un-'))
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

function damage(fromPage: number, toPage: number): void {
  const file = join(dir, 'diary.db')
  const raw = readFileSync(file)
  for (let p = fromPage; p <= toPage && p * 4096 < raw.length; p++) {
    raw.fill(7, p * 4096 + 100, p * 4096 + 600)
  }
  writeFileSync(file, raw)
}

describe('openVerified', () => {
  it('opens a healthy file without touching it', async () => {
    const { db, key } = await createVault(dir, 'secret1')
    saveEntry(db, '2026-11-28', doc('день'))
    createBackup(dir, db, 'daily')
    db.close()
    const opened = openVerified(dir, key)
    expect(opened?.notice).toBeNull()
    expect(opened && getEntry(opened.db, '2026-11-28')).toEqual(doc('день'))
    opened?.db.close()
    expect(listBackups(dir).map((b) => b.reason)).toEqual(['daily'])
  })

  it('restores a copy when even the first page is damaged instead of claiming a wrong password', async () => {
    const { db, key } = await createVault(dir, 'secret1')
    saveEntry(db, '2026-11-28', doc('збережене'))
    createBackup(dir, db, 'daily')
    db.close()
    damage(0, 0)
    const opened = openVerified(dir, key)
    expect(opened?.notice).toMatch(/пошкоджен/)
    expect(opened && getEntry(opened.db, '2026-11-28')).toEqual(doc('збережене'))
    opened?.db.close()
    expect(listBackups(dir).some((b) => b.reason === 'damaged')).toBe(true)
  })

  it('returns null only when the file is unreadable and there is no healthy copy', async () => {
    const { db, key } = await createVault(dir, 'secret1')
    db.close()
    damage(0, 0)
    expect(openVerified(dir, key)).toBeNull()
  })
})
