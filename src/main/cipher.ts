import Database from 'better-sqlite3-multiple-ciphers'
import type { Db } from './db'

export function applyKey(db: Db, key: Buffer): void {
  db.pragma("cipher='sqlcipher'")
  db.pragma('legacy=4')
  db.pragma(`key="x'${key.toString('hex')}'"`)
}

// Returns null when the file is missing or the key does not open it.
export function openEncrypted(path: string, key: Buffer): Db | null {
  let db: Db
  try {
    db = new Database(path, { fileMustExist: true })
  } catch {
    return null
  }
  try {
    applyKey(db, key)
    db.prepare('SELECT count(*) FROM sqlite_master').get()
    return db
  } catch {
    db.close()
    return null
  }
}
