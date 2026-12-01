import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
} from 'node:fs'
import { join } from 'node:path'
import type { BackupInfo } from '../shared/types'
import { openEncrypted } from './cipher'
import type { Db } from './db'

const BACKUP_DIR = 'backups'
const DB_FILE = 'diary.db'
const KEEP_DAILY = 30
const KEEP_OTHER = 10
// A damaged original is evidence and possibly the only copy of recent text: never pruned.
const NEVER_PRUNED = new Set(['damaged'])
const NAME = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z-([a-z-]+)\.db$/

const stamp = (d: Date): string => d.toISOString().replace(/[:.]/g, '-')

export type Health = 'ok' | 'damaged' | 'unknown'

// Only a reported problem counts as damage; an error while checking proves nothing.
export function checkHealth(db: Db): Health {
  try {
    return db.pragma('quick_check', { simple: true }) === 'ok' ? 'ok' : 'damaged'
  } catch (e) {
    const code = (e as { code?: string }).code ?? ''
    return code === 'SQLITE_CORRUPT' || code === 'SQLITE_NOTADB' ? 'damaged' : 'unknown'
  }
}

export function listBackups(dir: string): BackupInfo[] {
  const folder = join(dir, BACKUP_DIR)
  if (!existsSync(folder)) return []
  return readdirSync(folder)
    .map((name) => ({ name, m: name.match(NAME) }))
    .filter((f): f is { name: string; m: RegExpMatchArray } => f.m !== null)
    .map(({ name, m }) => ({
      name,
      createdAt: `${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`,
      reason: m[6],
      size: statSync(join(folder, name)).size,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function isKnownBackup(dir: string, name: string): boolean {
  return listBackups(dir).some((b) => b.name === name)
}

export function lastBackupTime(dir: string, reason = 'daily'): number | null {
  const latest = listBackups(dir).find((b) => b.reason === reason)
  return latest ? Date.parse(latest.createdAt) : null
}

function prune(dir: string, keep: string | undefined): void {
  const seen = new Map<string, number>()
  for (const b of listBackups(dir)) {
    const count = (seen.get(b.reason) ?? 0) + 1
    seen.set(b.reason, count)
    const limit = b.reason === 'daily' ? KEEP_DAILY : KEEP_OTHER
    if (count > limit && b.name !== keep && !NEVER_PRUNED.has(b.reason)) {
      rmSync(join(dir, BACKUP_DIR, b.name), { force: true })
    }
  }
}

// VACUUM INTO writes a consistent copy encrypted with the same key as the open database.
export function createBackup(
  dir: string,
  db: Db,
  reason: string,
  now = new Date(),
  keep?: string,
): string {
  const folder = join(dir, BACKUP_DIR)
  mkdirSync(folder, { recursive: true })
  const name = `${stamp(now)}-${reason}.db`
  const path = join(folder, name)
  rmSync(path, { force: true })
  db.exec(`VACUUM INTO '${path.replace(/'/g, "''")}'`)
  prune(dir, keep)
  return name
}

function isHealthyBackup(dir: string, name: string, key: Buffer): boolean {
  const db = openEncrypted(join(dir, BACKUP_DIR, name), key)
  if (!db) return false
  const ok = checkHealth(db) === 'ok'
  db.close()
  return ok
}

function putInPlace(dir: string, name: string): void {
  const tmp = join(dir, `${DB_FILE}.restore`)
  copyFileSync(join(dir, BACKUP_DIR, name), tmp)
  renameSync(tmp, join(dir, DB_FILE))
}

// The current database must be closed; the caller backs it up first and reopens (and migrates)
// the restored file the usual way.
export function restoreBackup(dir: string, name: string, key: Buffer): boolean {
  if (!isKnownBackup(dir, name) || !isHealthyBackup(dir, name, key)) return false
  putInPlace(dir, name)
  return true
}

// Copies entries that are newer (or missing) in the restored database, row by row, so that
// whatever is still readable in a damaged file is not lost.
export function rescueNewerEntries(sourcePath: string, key: Buffer, target: Db): number {
  const source = openEncrypted(sourcePath, key)
  if (!source) return 0
  let rescued = 0
  try {
    const dates = source.prepare('SELECT date FROM entries').pluck().all() as string[]
    const read = source.prepare('SELECT content, updated_at FROM entries WHERE date = ?')
    const current = target.prepare('SELECT updated_at FROM entries WHERE date = ?').pluck()
    const write = target.prepare(
      `INSERT INTO entries (date, content, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(date) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at`,
    )
    for (const date of dates) {
      try {
        const row = read.get(date) as { content: string; updated_at: string } | undefined
        if (!row) continue
        JSON.parse(row.content)
        const have = current.get(date) as string | undefined
        if (have && have >= row.updated_at) continue
        write.run(date, row.content, row.updated_at)
        rescued++
      } catch {
        // This row sits on a damaged page; the others may still be readable.
      }
    }
  } catch {
    // The table itself is unreadable; nothing more to rescue.
  } finally {
    source.close()
  }
  return rescued
}

// Moves the damaged file into backups (never pruned, never deleted) and puts the newest healthy
// copy in its place. Returns the copy's name, or null when there is none (the file stays put).
export function replaceDamaged(
  dir: string,
  key: Buffer,
  now = new Date(),
): { restored: string; damaged: string } | null {
  const healthy = listBackups(dir).find(
    (b) => b.reason !== 'damaged' && isHealthyBackup(dir, b.name, key),
  )
  if (!healthy) return null
  mkdirSync(join(dir, BACKUP_DIR), { recursive: true })
  const damaged = `${stamp(now)}-damaged.db`
  renameSync(join(dir, DB_FILE), join(dir, BACKUP_DIR, damaged))
  putInPlace(dir, healthy.name)
  return { restored: healthy.name, damaged }
}

export function damagedPath(dir: string, name: string): string {
  return join(dir, BACKUP_DIR, name)
}

// A database left without its vault (vault files lost) is kept, never deleted, before setup
// creates a new one.
export function setAsideOrphan(dir: string, now = new Date()): void {
  const file = join(dir, DB_FILE)
  if (existsSync(file)) renameSync(file, join(dir, `diary-orphan-${stamp(now)}.db`))
}
