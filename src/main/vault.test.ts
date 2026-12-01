import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { DocJson } from '../shared/types'
import { getEntry, saveEntry } from './db'
import {
  changePassword,
  createVault,
  openWithKey,
  openWithPassword,
  readVault,
  vaultExists,
} from './vault'

const SECRET: DocJson = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'таємний запис' }] }],
}

let dir: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'tainopys-'))
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

describe('vault', () => {
  it('creates an encrypted database that does not leak text', async () => {
    expect(vaultExists(dir)).toBe(false)
    const { db } = await createVault(dir, 'secret1')
    saveEntry(db, '2026-11-28', SECRET)
    db.close()

    expect(vaultExists(dir)).toBe(true)
    const raw = readFileSync(join(dir, 'diary.db'))
    expect(raw.includes(Buffer.from('SQLite format 3'))).toBe(false)
    expect(raw.includes(Buffer.from('таємний запис'))).toBe(false)
  })

  it('rejects a wrong password and still opens with the right one afterwards', async () => {
    const created = await createVault(dir, 'secret1')
    saveEntry(created.db, '2026-11-28', SECRET)
    created.db.close()

    expect(await openWithPassword(dir, 'wrongpw')).toBeNull()
    expect(await openWithPassword(dir, '')).toBeNull()
    expect(await openWithPassword(dir, 'secret2')).toBeNull()

    const opened = await openWithPassword(dir, 'secret1')
    expect(opened).not.toBeNull()
    expect(opened && getEntry(opened.db, '2026-11-28')).toEqual(SECRET)
    opened?.db.close()
  })

  it('opens with the derived key and refuses a random key', async () => {
    const { db, key } = await createVault(dir, 'secret1')
    db.close()

    const byKey = openWithKey(dir, key)
    expect(byKey).not.toBeNull()
    byKey?.close()
    expect(openWithKey(dir, Buffer.alloc(32, 7))).toBeNull()
  })

  it('changes the password, keeps data and rotates the salt', async () => {
    const { db } = await createVault(dir, 'secret1')
    saveEntry(db, '2026-11-28', SECRET)
    const oldSalt = readVault(dir).salt

    expect(await changePassword(dir, db, 'wrong', 'newpass')).toBeNull()
    const newKey = await changePassword(dir, db, 'secret1', 'newpass')
    expect(newKey).toBeInstanceOf(Buffer)
    db.close()

    expect(readVault(dir).salt).not.toBe(oldSalt)
    expect(await openWithPassword(dir, 'secret1')).toBeNull()
    const reopened = await openWithPassword(dir, 'newpass')
    expect(reopened && getEntry(reopened.db, '2026-11-28')).toEqual(SECRET)
    reopened?.db.close()
  })
})

describe('vault durability', () => {
  it('never leaves the diary unopenable when vault.json cannot be overwritten', async () => {
    const { chmodSync } = await import('node:fs')
    const { db } = await createVault(dir, 'secret1')
    saveEntry(db, '2026-11-28', SECRET)
    chmodSync(join(dir, 'vault.json'), 0o444)

    await changePassword(dir, db, 'secret1', 'newpass').catch(() => null)
    db.close()

    const byOld = await openWithPassword(dir, 'secret1')
    const byNew = await openWithPassword(dir, 'newpass')
    const opened = byOld ?? byNew
    expect(opened).not.toBeNull()
    expect(opened && getEntry(opened.db, '2026-11-28')).toEqual(SECRET)
    byOld?.db.close()
    byNew?.db.close()
  })
})

describe('interrupted setup', () => {
  it('creates a vault even if a leftover diary.db exists without vault.json', async () => {
    const { writeFileSync } = await import('node:fs')
    writeFileSync(join(dir, 'diary.db'), Buffer.alloc(4096, 9))
    const { db } = await createVault(dir, 'secret1')
    saveEntry(db, '2026-11-28', SECRET)
    db.close()
    const opened = await openWithPassword(dir, 'secret1')
    expect(opened && getEntry(opened.db, '2026-11-28')).toEqual(SECRET)
    opened?.db.close()
  })
})

describe('password change interrupted before vault.json was replaced', () => {
  it('opens with the new password from vault.json.tmp and promotes it', async () => {
    const { readFileSync: read, writeFileSync: write, existsSync } = await import('node:fs')
    const { db } = await createVault(dir, 'secret1')
    saveEntry(db, '2026-11-28', SECRET)
    const oldVault = read(join(dir, 'vault.json'))
    await changePassword(dir, db, 'secret1', 'newpass')
    db.close()
    // Simulate a rename that never happened: new salt only in the temp file.
    write(join(dir, 'vault.json.tmp'), read(join(dir, 'vault.json')))
    write(join(dir, 'vault.json'), oldVault)

    const opened = await openWithPassword(dir, 'newpass')
    expect(opened && getEntry(opened.db, '2026-11-28')).toEqual(SECRET)
    opened?.db.close()
    expect(existsSync(join(dir, 'vault.json.tmp'))).toBe(false)
    expect(await openWithPassword(dir, 'newpass')).not.toBeNull()
  })
})
