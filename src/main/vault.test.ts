import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3-multiple-ciphers'
import { argon2id } from 'hash-wasm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { DocJson } from '../shared/types'
import { getEntry, migrate, saveEntry } from './db'
import {
  changePassword,
  createRecoveryCode,
  createVault,
  hasRecoveryCode,
  normalizeRecoveryCode,
  openWithKey,
  openWithPassword,
  readVault,
  recoverWithCode,
  repairVault,
  unlockKeyWithPassword,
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
  chmodSync(dir, 0o755)
  rmSync(dir, { recursive: true, force: true })
})

async function withEntry(password = 'secret1') {
  const created = await createVault(dir, password)
  saveEntry(created.db, '2026-11-28', SECRET)
  created.db.close()
  return created
}

describe('vault', () => {
  it('creates an encrypted database that does not leak text', async () => {
    expect(vaultExists(dir)).toBe(false)
    await withEntry()
    expect(vaultExists(dir)).toBe(true)
    const raw = readFileSync(join(dir, 'diary.db'))
    expect(raw.includes(Buffer.from('SQLite format 3'))).toBe(false)
    expect(raw.includes(Buffer.from('таємний запис'))).toBe(false)
  })

  it('rejects a wrong password and still opens with the right one afterwards', async () => {
    await withEntry()
    expect(await openWithPassword(dir, 'wrongpw')).toBeNull()
    expect(await openWithPassword(dir, '')).toBeNull()
    const opened = await openWithPassword(dir, 'secret1')
    expect(opened && getEntry(opened.db, '2026-11-28')).toEqual(SECRET)
    opened?.db.close()
  })

  it('opens with the master key and refuses a random key', async () => {
    const { key } = await withEntry()
    const byKey = openWithKey(dir, key)
    expect(byKey).not.toBeNull()
    byKey?.close()
    expect(openWithKey(dir, Buffer.alloc(32, 7))).toBeNull()
  })

  it('creates a vault even if a leftover diary.db exists without vault.json', async () => {
    writeFileSync(join(dir, 'diary.db'), Buffer.alloc(4096, 9))
    await withEntry()
    const opened = await openWithPassword(dir, 'secret1')
    expect(opened && getEntry(opened.db, '2026-11-28')).toEqual(SECRET)
    opened?.db.close()
  })
})

describe('password change', () => {
  it('keeps data, rejects a wrong current password and swaps the passwords', async () => {
    const { key } = await withEntry()
    expect(await changePassword(dir, 'wrong', 'newpass')).toBe(false)
    expect(await changePassword(dir, 'secret1', 'newpass')).toBe(true)
    expect(await openWithPassword(dir, 'secret1')).toBeNull()
    const opened = await openWithPassword(dir, 'newpass')
    expect(opened?.key.equals(key)).toBe(true)
    expect(opened && getEntry(opened.db, '2026-11-28')).toEqual(SECRET)
    opened?.db.close()
  })

  it('never re-encrypts the database, so a failed vault write cannot orphan it', async () => {
    await withEntry()
    const before = readFileSync(join(dir, 'diary.db'))
    chmodSync(dir, 0o555)
    await changePassword(dir, 'secret1', 'newpass').catch(() => false)
    chmodSync(dir, 0o755)
    expect(readFileSync(join(dir, 'diary.db')).equals(before)).toBe(true)
    const opened =
      (await openWithPassword(dir, 'secret1')) ?? (await openWithPassword(dir, 'newpass'))
    expect(opened && getEntry(opened.db, '2026-11-28')).toEqual(SECRET)
    opened?.db.close()
  })
})

describe('recovery code', () => {
  it('is created with the vault and restores access with a new password', async () => {
    const { recoveryCode } = await withEntry()
    expect(recoveryCode).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){5}[0-9A-HJKMNP-TV-Z]{4}$/)
    expect(hasRecoveryCode(dir)).toBe(true)

    const typed = recoveryCode.toLowerCase().replace(/-/g, ' ')
    const recovered = await recoverWithCode(dir, typed, 'brandnew')
    expect(recovered && getEntry(recovered.db, '2026-11-28')).toEqual(SECRET)
    recovered?.db.close()
    expect(await openWithPassword(dir, 'secret1')).toBeNull()
    const opened = await openWithPassword(dir, 'brandnew')
    expect(opened).not.toBeNull()
    opened?.db.close()
  })

  it('rejects a wrong code without touching the password', async () => {
    await withEntry()
    expect(await recoverWithCode(dir, 'AAAA-BBBB-CCCC-DDDD-EEEE-FFFF', 'brandnew')).toBeNull()
    const opened = await openWithPassword(dir, 'secret1')
    expect(opened).not.toBeNull()
    opened?.db.close()
  })

  it('replaces the old code only with the current password', async () => {
    const { recoveryCode } = await withEntry()
    expect(await createRecoveryCode(dir, 'wrong')).toBeNull()
    const next = await createRecoveryCode(dir, 'secret1')
    expect(next).not.toBeNull()
    expect(await recoverWithCode(dir, recoveryCode, 'brandnew')).toBeNull()
    const recovered = next ? await recoverWithCode(dir, next, 'brandnew') : null
    expect(recovered).not.toBeNull()
    recovered?.db.close()
  })

  it('reads easily confused characters the way they were meant', () => {
    expect(normalizeRecoveryCode(' ABCD-0O1I-LXYZ ')).toBe('ABCD00111XYZ')
  })
})

describe('vault.json damage', () => {
  it('falls back to the reserve copy', async () => {
    await withEntry()
    writeFileSync(join(dir, 'vault.json'), '{ broken')
    const again = await openWithPassword(dir, 'secret1')
    expect(again && getEntry(again.db, '2026-11-28')).toEqual(SECRET)
    again?.db.close()
  })
})

describe('diaries created by version 0.1.0', () => {
  it('opens a v1 vault, keeps its key and upgrades it to wrapped keys', async () => {
    const salt = '00112233445566778899aabbccddeeff'
    const key = Buffer.from(
      await argon2id({
        password: 'secret1',
        salt: Buffer.from(salt, 'hex'),
        memorySize: 65536,
        iterations: 3,
        parallelism: 1,
        hashLength: 32,
        outputType: 'binary',
      }),
    )
    const legacy = new Database(join(dir, 'diary.db'))
    legacy.pragma("cipher='sqlcipher'")
    legacy.pragma('legacy=4')
    legacy.pragma(`key="x'${key.toString('hex')}'"`)
    migrate(legacy)
    saveEntry(legacy, '2026-11-28', SECRET)
    legacy.close()
    writeFileSync(
      join(dir, 'vault.json'),
      JSON.stringify({ version: 1, salt, kdf: { m: 65536, t: 3, p: 1 }, touchId: null }),
    )

    const opened = await openWithPassword(dir, 'secret1')
    expect(opened?.key.equals(key)).toBe(true)
    expect(opened && getEntry(opened.db, '2026-11-28')).toEqual(SECRET)
    opened?.db.close()
    expect(readVault(dir).version).toBe(2)
    expect(hasRecoveryCode(dir)).toBe(false)
    const again = await openWithPassword(dir, 'secret1')
    expect(again).not.toBeNull()
    again?.db.close()
  })
})

describe('reserve vault copy', () => {
  it('survives a damaged vault.json across several unlocks', async () => {
    await withEntry()
    writeFileSync(join(dir, 'vault.json'), '{ broken')
    const first = await openWithPassword(dir, 'secret1')
    first?.db.close()
    repairVault(dir)
    const second = await openWithPassword(dir, 'secret1')
    expect(second && getEntry(second.db, '2026-11-28')).toEqual(SECRET)
    second?.db.close()
  })

  it('is never stale: the new password works even if vault.json breaks right after a change', async () => {
    await withEntry()
    expect(await changePassword(dir, 'secret1', 'newpass')).toBe(true)
    writeFileSync(join(dir, 'vault.json'), '')
    const opened = await openWithPassword(dir, 'newpass')
    expect(opened).not.toBeNull()
    opened?.db.close()
  })

  it('never overwrites a good reserve with a broken vault.json', async () => {
    await withEntry()
    writeFileSync(join(dir, 'vault.json'), '{ broken')
    repairVault(dir)
    expect(JSON.parse(readFileSync(join(dir, 'vault.backup.json'), 'utf8')).version).toBe(2)
    expect(JSON.parse(readFileSync(join(dir, 'vault.json'), 'utf8')).version).toBe(2)
  })
})

describe('recovery code typed with the Ukrainian layout', () => {
  it('maps keys to the Latin letters they sit on', () => {
    expect(normalizeRecoveryCode('йи2ч-46ие')).toBe('QB2X46BT')
  })
})

describe('unlockKeyWithPassword', () => {
  it('returns the key for the right password and null for a wrong one', async () => {
    const { key } = await withEntry()
    expect(await unlockKeyWithPassword(dir, 'wrongpw')).toBeNull()
    expect((await unlockKeyWithPassword(dir, 'secret1'))?.equals(key)).toBe(true)
  })
})
