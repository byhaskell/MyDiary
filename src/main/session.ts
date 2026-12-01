import type { Db } from './db'

let db: Db | null = null
let key: Buffer | null = null
let lockListener: (() => void) | null = null

export function onLocked(listener: () => void): void {
  lockListener = listener
}

export function setSession(nextDb: Db, nextKey: Buffer): void {
  if (db && db !== nextDb) db.close()
  if (key && key !== nextKey) key.fill(0)
  db = nextDb
  key = nextKey
}

export function isUnlocked(): boolean {
  return db !== null
}

export function getDb(): Db {
  if (!db) throw new Error('locked')
  return db
}

export function getKey(): Buffer {
  if (!key) throw new Error('locked')
  return key
}

export function lock(): void {
  db?.close()
  key?.fill(0)
  db = null
  key = null
  lockListener?.()
}
