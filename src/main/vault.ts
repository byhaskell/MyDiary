import { randomBytes } from 'node:crypto'
import {
  closeSync,
  existsSync,
  fsyncSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeSync,
} from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3-multiple-ciphers'
import { argon2id } from 'hash-wasm'
import { type Db, migrate } from './db'

export type Kdf = { m: number; t: number; p: number }

export type VaultFile = {
  version: 1
  salt: string
  kdf: Kdf
  touchId: string | null
}

const VAULT_FILE = 'vault.json'
const DB_FILE = 'diary.db'
const KDF: Kdf = { m: 65536, t: 3, p: 1 }

export function vaultExists(dir: string): boolean {
  return existsSync(join(dir, VAULT_FILE))
}

export function readVault(dir: string): VaultFile {
  return JSON.parse(readFileSync(join(dir, VAULT_FILE), 'utf8'))
}

// Losing the salt makes every entry unreadable, so the file is replaced atomically.
function writeVaultTemp(dir: string, v: VaultFile): string {
  const tmp = join(dir, `${VAULT_FILE}.tmp`)
  const fd = openSync(tmp, 'w')
  try {
    writeSync(fd, JSON.stringify(v, null, 2))
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
  return tmp
}

export function writeVault(dir: string, v: VaultFile): void {
  renameSync(writeVaultTemp(dir, v), join(dir, VAULT_FILE))
}

async function deriveKey(password: string, salt: string, kdf: Kdf): Promise<Buffer> {
  const hash = await argon2id({
    password,
    salt: Buffer.from(salt, 'hex'),
    memorySize: kdf.m,
    iterations: kdf.t,
    parallelism: kdf.p,
    hashLength: 32,
    outputType: 'binary',
  })
  return Buffer.from(hash)
}

function applyKey(db: Db, key: Buffer, pragma: 'key' | 'rekey'): void {
  db.pragma("cipher='sqlcipher'")
  db.pragma('legacy=4')
  db.pragma(`${pragma}="x'${key.toString('hex')}'"`)
}

export function openWithKey(dir: string, key: Buffer): Db | null {
  const db = new Database(join(dir, DB_FILE), { fileMustExist: true })
  try {
    applyKey(db, key, 'key')
    db.prepare('SELECT count(*) FROM sqlite_master').get()
    migrate(db)
    return db
  } catch {
    db.close()
    return null
  }
}

export async function createVault(dir: string, password: string): Promise<{ db: Db; key: Buffer }> {
  const salt = randomBytes(16).toString('hex')
  const key = await deriveKey(password, salt, KDF)
  // Without vault.json a leftover database (crashed first setup) can never be opened.
  rmSync(join(dir, DB_FILE), { force: true })
  const db = new Database(join(dir, DB_FILE))
  applyKey(db, key, 'key')
  migrate(db)
  writeVault(dir, { version: 1, salt, kdf: KDF, touchId: null })
  return { db, key }
}

export async function openWithPassword(
  dir: string,
  password: string,
): Promise<{ db: Db; key: Buffer } | null> {
  if (!password) return null
  const vault = readVault(dir)
  const key = await deriveKey(password, vault.salt, vault.kdf)
  const db = openWithKey(dir, key)
  if (db) return { db, key }
  return openWithPendingVault(dir, password)
}

// A password change rekeys the database before vault.json is replaced; if that last step
// failed, the new salt is still in the temp file.
async function openWithPendingVault(
  dir: string,
  password: string,
): Promise<{ db: Db; key: Buffer } | null> {
  const tmp = join(dir, `${VAULT_FILE}.tmp`)
  if (!existsSync(tmp)) return null
  const pending = JSON.parse(readFileSync(tmp, 'utf8')) as VaultFile
  const key = await deriveKey(password, pending.salt, pending.kdf)
  const db = openWithKey(dir, key)
  if (!db) return null
  try {
    renameSync(tmp, join(dir, VAULT_FILE))
  } catch {
    // Still locked (e.g. by antivirus); the temp file keeps working until a later open succeeds.
  }
  return { db, key }
}

export async function changePassword(
  dir: string,
  db: Db,
  current: string,
  next: string,
): Promise<Buffer | null> {
  const check = await openWithPassword(dir, current)
  if (!check) return null
  check.db.close()

  const vault = readVault(dir)
  const salt = randomBytes(16).toString('hex')
  const key = await deriveKey(next, salt, KDF)
  // The new salt must be on disk before rekey, otherwise a failed write orphans the database.
  const tmp = writeVaultTemp(dir, { ...vault, salt, kdf: KDF })
  db.pragma(`rekey="x'${key.toString('hex')}'"`)
  try {
    renameSync(tmp, join(dir, VAULT_FILE))
  } catch {
    // The database already uses the new key; openWithPendingVault finishes the swap later.
  }
  return key
}
