import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { DocJson } from '../shared/types'
import {
  checkHealth,
  createBackup,
  lastBackupTime,
  listBackups,
  replaceDamaged,
  rescueNewerEntries,
  restoreBackup,
} from './backups'
import { openEncrypted } from './cipher'
import { getEntry, saveEntry } from './db'
import { createVault, openWithKey } from './vault'

const doc = (text: string): DocJson => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})

let dir: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'tainopys-bk-'))
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

describe('backups', () => {
  it('writes an encrypted copy that the same key opens', async () => {
    const { db, key } = await createVault(dir, 'secret1')
    saveEntry(db, '2026-11-28', doc('таємний запис'))
    const name = createBackup(dir, db, 'daily', new Date('2026-12-01T10:00:00Z'))
    db.close()
    const raw = readFileSync(join(dir, 'backups', name))
    expect(raw.includes(Buffer.from('таємний запис'))).toBe(false)
    expect(listBackups(dir)).toEqual([
      expect.objectContaining({ name, reason: 'daily', createdAt: '2026-12-01T10:00:00.000Z' }),
    ])
    expect(lastBackupTime(dir)).toBe(Date.parse('2026-12-01T10:00:00Z'))
    expect(key).toBeInstanceOf(Buffer)
  })

  it('keeps only the 30 newest copies', async () => {
    const { db } = await createVault(dir, 'secret1')
    for (let i = 0; i < 32; i++) createBackup(dir, db, 'daily', new Date(Date.UTC(2026, 10, 1 + i)))
    db.close()
    const names = listBackups(dir).map((b) => b.name)
    expect(names).toHaveLength(30)
    expect(names[0]).toContain('2026-12-02')
  })

  it('restores the whole base from a copy', async () => {
    const { db, key } = await createVault(dir, 'secret1')
    saveEntry(db, '2026-11-28', doc('до'))
    const name = createBackup(dir, db, 'daily')
    saveEntry(db, '2026-11-28', doc('після'))
    db.close()
    expect(restoreBackup(dir, name, key)).toBe(true)
    const restored = openWithKey(dir, key)
    expect(restored && getEntry(restored, '2026-11-28')).toEqual(doc('до'))
    restored?.close()
  })

  it('swaps a damaged base for the newest healthy copy and keeps the damaged file', async () => {
    const { db, key } = await createVault(dir, 'secret1')
    for (let i = 1; i <= 28; i++) {
      saveEntry(db, `2026-11-${String(i).padStart(2, '0')}`, doc(`запис ${i} ${'x'.repeat(400)}`))
    }
    createBackup(dir, db, 'daily')
    db.close()

    const file = join(dir, 'diary.db')
    const raw = readFileSync(file)
    raw.fill(7, 4096 * 3, 4096 * 3 + 500)
    writeFileSync(file, raw)
    const damaged = openWithKey(dir, key)
    expect(damaged && checkHealth(damaged)).toBe('damaged')
    damaged?.close()

    expect(replaceDamaged(dir, key)).not.toBeNull()
    expect(listBackups(dir).some((b) => b.reason === 'damaged')).toBe(true)
    const healed = openWithKey(dir, key)
    expect(healed && checkHealth(healed)).toBe('ok')
    expect(healed && getEntry(healed, '2026-11-15')).toEqual(doc(`запис 15 ${'x'.repeat(400)}`))
    healed?.close()
  })

  it('leaves the damaged file in place when there is no healthy copy', async () => {
    const { db, key } = await createVault(dir, 'secret1')
    db.close()
    expect(replaceDamaged(dir, key)).toBeNull()
    expect(existsSync(join(dir, 'diary.db'))).toBe(true)
  })
})

describe('retention and safety', () => {
  it('keeps 30 daily copies and 10 of every other kind separately', async () => {
    const { db } = await createVault(dir, 'secret1')
    for (let i = 0; i < 32; i++) createBackup(dir, db, 'daily', new Date(Date.UTC(2026, 9, 1 + i)))
    for (let i = 0; i < 12; i++)
      createBackup(dir, db, 'manual', new Date(Date.UTC(2026, 10, 1 + i)))
    db.close()
    const reasons = listBackups(dir).map((b) => b.reason)
    expect(reasons.filter((r) => r === 'daily')).toHaveLength(30)
    expect(reasons.filter((r) => r === 'manual')).toHaveLength(10)
  })

  it('never prunes the copy that is about to be restored', async () => {
    const { db } = await createVault(dir, 'secret1')
    const names: string[] = []
    for (let i = 0; i < 10; i++) {
      names.push(createBackup(dir, db, 'before-restore', new Date(Date.UTC(2026, 10, 1 + i))))
    }
    createBackup(dir, db, 'before-restore', new Date(Date.UTC(2026, 10, 20)), names[0])
    db.close()
    expect(listBackups(dir).some((b) => b.name === names[0])).toBe(true)
  })

  it('refuses names that are not listed backups', async () => {
    const { db, key } = await createVault(dir, 'secret1')
    db.close()
    expect(restoreBackup(dir, '../diary.db', key)).toBe(false)
  })

  it('treats an error during the check as unknown, not as damage', async () => {
    const { db } = await createVault(dir, 'secret1')
    db.close()
    expect(checkHealth(db)).toBe('unknown')
  })

  it('rescues entries that are newer in another file', async () => {
    const { db, key } = await createVault(dir, 'secret1')
    saveEntry(db, '2026-11-01', doc('старе'), new Date('2026-11-01T09:00:00Z'))
    const name = createBackup(dir, db, 'daily', new Date('2026-11-01T10:00:00Z'))
    saveEntry(db, '2026-11-02', doc('новий день'), new Date('2026-11-02T10:00:00Z'))
    saveEntry(db, '2026-11-01', doc('старе, дописане'), new Date('2026-11-02T11:00:00Z'))
    db.close()
    const target = openWithKey(dir, key)
    if (!target) throw new Error('no db')
    const restoredPath = join(dir, 'backups', name)
    const restored = openEncrypted(restoredPath, key)
    if (!restored) throw new Error('no copy')
    expect(rescueNewerEntries(join(dir, 'diary.db'), key, restored)).toBe(2)
    expect(getEntry(restored, '2026-11-02')).toEqual(doc('новий день'))
    expect(getEntry(restored, '2026-11-01')).toEqual(doc('старе, дописане'))
    restored.close()
    target.close()
  })
})
