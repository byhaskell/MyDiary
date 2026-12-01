import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import {
  closeSync,
  existsSync,
  fsyncSync,
  openSync,
  readFileSync,
  renameSync,
  writeSync,
} from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3-multiple-ciphers'
import { argon2id } from 'hash-wasm'
import { normalizeRecoveryCode } from '../shared/recoveryCode'
import { createBackup, setAsideOrphan } from './backups'
import { applyKey, openEncrypted } from './cipher'
import { type Db, migrate, needsMigration } from './db'

export { normalizeRecoveryCode }

export type Kdf = { m: number; t: number; p: number }

// The database key is random; vault.json stores it encrypted ("wrapped") by the password
// and by the recovery code, so either one can open it and neither change touches the database.
type Wrapped = { salt: string; iv: string; tag: string; data: string; kdf?: Kdf }

export type VaultFile = {
  version: 2
  kdf: Kdf
  password: Wrapped
  recovery: Wrapped | null
  touchId: string | null
}

// Written by 0.1.0: the database key was derived from the password directly.
type LegacyVault = { version: 1; salt: string; kdf: Kdf; touchId: string | null }

type AnyVault = VaultFile | LegacyVault

const VAULT_FILE = 'vault.json'
const VAULT_RESERVE = 'vault.backup.json'
const DB_FILE = 'diary.db'
const KDF: Kdf = { m: 65536, t: 3, p: 1 }
// Crockford base32: no I, L, O, U, so the code survives being read aloud or handwritten.
const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
export function vaultExists(dir: string): boolean {
  return existsSync(join(dir, VAULT_FILE)) || existsSync(join(dir, VAULT_RESERVE))
}

function parseVault(path: string): AnyVault | null {
  try {
    const v = JSON.parse(readFileSync(path, 'utf8'))
    return v?.version === 1 || v?.version === 2 ? v : null
  } catch {
    return null
  }
}

export function readVault(dir: string): AnyVault {
  const vault = parseVault(join(dir, VAULT_FILE)) ?? parseVault(join(dir, VAULT_RESERVE))
  if (!vault) throw new Error('vault unreadable')
  return vault
}

function fsyncDir(dir: string): void {
  try {
    const fd = openSync(dir, 'r')
    fsyncSync(fd)
    closeSync(fd)
  } catch {
    // Windows cannot open directories; NTFS journals the rename itself.
  }
}

function writeAtomically(dir: string, name: string, content: string): void {
  const tmp = join(dir, `${name}.tmp`)
  const fd = openSync(tmp, 'w')
  try {
    writeSync(fd, content)
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
  renameSync(tmp, join(dir, name))
  fsyncDir(dir)
}

// Losing the wrapped key loses every entry, so both copies are always written, never copied over.
export function writeVault(dir: string, v: AnyVault): void {
  const content = JSON.stringify(v, null, 2)
  writeAtomically(dir, VAULT_FILE, content)
  writeAtomically(dir, VAULT_RESERVE, content)
}

// Rewrites whichever copy is unreadable from the readable one.
export function repairVault(dir: string): void {
  const main = parseVault(join(dir, VAULT_FILE))
  const reserve = parseVault(join(dir, VAULT_RESERVE))
  if (main && reserve && JSON.stringify(main) === JSON.stringify(reserve)) return
  const good = main ?? reserve
  if (good) writeVault(dir, good)
}

async function deriveKey(secret: string, salt: string, kdf: Kdf): Promise<Buffer> {
  const hash = await argon2id({
    password: secret,
    salt: Buffer.from(salt, 'hex'),
    memorySize: kdf.m,
    iterations: kdf.t,
    parallelism: kdf.p,
    hashLength: 32,
    outputType: 'binary',
  })
  return Buffer.from(hash)
}

async function wrapKey(secret: string, key: Buffer): Promise<Wrapped> {
  const salt = randomBytes(16).toString('hex')
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', await deriveKey(secret, salt, KDF), iv)
  const data = Buffer.concat([cipher.update(key), cipher.final()])
  return {
    salt,
    iv: iv.toString('hex'),
    tag: cipher.getAuthTag().toString('hex'),
    data: data.toString('hex'),
    kdf: KDF,
  }
}

async function unwrapKey(secret: string, w: Wrapped, fallbackKdf: Kdf): Promise<Buffer | null> {
  try {
    const decipher = createDecipheriv(
      'aes-256-gcm',
      await deriveKey(secret, w.salt, w.kdf ?? fallbackKdf),
      Buffer.from(w.iv, 'hex'),
    )
    decipher.setAuthTag(Buffer.from(w.tag, 'hex'))
    return Buffer.concat([decipher.update(Buffer.from(w.data, 'hex')), decipher.final()])
  } catch {
    return null
  }
}

function generateRecoveryCode(): string {
  const chars = [...randomBytes(24)].map((b) => CODE_ALPHABET[b & 31])
  return Array.from({ length: 6 }, (_, i) => chars.slice(i * 4, i * 4 + 4).join('')).join('-')
}

// Opens and migrates; used once the key is known to be right. Unlock goes through openVerified.
export function openWithKey(dir: string, key: Buffer): Db | null {
  const db = openEncrypted(join(dir, DB_FILE), key)
  if (!db) return null
  if (needsMigration(db)) {
    try {
      // A schema change from an update is the one bulk rewrite of the data; keep a copy first.
      createBackup(dir, db, 'before-update')
    } catch {
      // A full disk must not lock the person out; the migration runs in a transaction anyway.
    }
  }
  migrate(db)
  return db
}

export async function createVault(
  dir: string,
  password: string,
): Promise<{ db: Db; key: Buffer; recoveryCode: string }> {
  const key = randomBytes(32)
  const recoveryCode = generateRecoveryCode()
  const vault: VaultFile = {
    version: 2,
    kdf: KDF,
    password: await wrapKey(password, key),
    recovery: await wrapKey(normalizeRecoveryCode(recoveryCode), key),
    touchId: null,
  }
  // A database without a vault cannot be opened, but it is moved aside rather than deleted.
  setAsideOrphan(dir)
  const db = new Database(join(dir, DB_FILE))
  applyKey(db, key)
  migrate(db)
  writeVault(dir, vault)
  return { db, key, recoveryCode }
}

export async function unlockKeyWithPassword(dir: string, password: string): Promise<Buffer | null> {
  if (!password) return null
  const vault = readVault(dir)
  if (vault.version === 2) return unwrapKey(password, vault.password, vault.kdf)

  const key = await deriveKey(password, vault.salt, vault.kdf)
  const probe = openEncrypted(join(dir, DB_FILE), key)
  if (!probe) return null
  probe.close()
  writeVault(dir, {
    version: 2,
    kdf: KDF,
    password: await wrapKey(password, key),
    recovery: null,
    touchId: vault.touchId,
  })
  return key
}

export async function openWithPassword(
  dir: string,
  password: string,
): Promise<{ db: Db; key: Buffer } | null> {
  const key = await unlockKeyWithPassword(dir, password)
  const db = key && openWithKey(dir, key)
  return key && db ? { db, key } : null
}

export async function changePassword(dir: string, current: string, next: string): Promise<boolean> {
  const vault = readVault(dir)
  if (vault.version !== 2) return false
  const key = await unwrapKey(current, vault.password, vault.kdf)
  if (!key) return false
  writeVault(dir, { ...vault, password: await wrapKey(next, key) })
  return true
}

export function hasRecoveryCode(dir: string): boolean {
  const vault = readVault(dir)
  return vault.version === 2 && vault.recovery !== null
}

export async function recoverKeyWithCode(
  dir: string,
  code: string,
  newPassword: string,
): Promise<Buffer | null> {
  const vault = readVault(dir)
  if (vault.version !== 2 || !vault.recovery) return null
  const key = await unwrapKey(normalizeRecoveryCode(code), vault.recovery, vault.kdf)
  if (!key) return null
  writeVault(dir, { ...vault, password: await wrapKey(newPassword, key) })
  return key
}

export async function recoverWithCode(
  dir: string,
  code: string,
  newPassword: string,
): Promise<{ db: Db; key: Buffer } | null> {
  const key = await recoverKeyWithCode(dir, code, newPassword)
  const db = key && openWithKey(dir, key)
  return key && db ? { db, key } : null
}

export async function createRecoveryCode(dir: string, password: string): Promise<string | null> {
  const vault = readVault(dir)
  if (vault.version !== 2) return null
  const key = await unwrapKey(password, vault.password, vault.kdf)
  if (!key) return null
  const code = generateRecoveryCode()
  writeVault(dir, { ...vault, recovery: await wrapKey(normalizeRecoveryCode(code), key) })
  return code
}
