import type Database from 'better-sqlite3-multiple-ciphers'
import { isEmptyDoc } from '../shared/doc'
import type { DocJson, EntryRow, Profile, Settings } from '../shared/types'

export type Db = Database.Database

// Append-only: each release that changes the schema adds a step; installed diaries run the missing ones.
const MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS profile (
     id INTEGER PRIMARY KEY CHECK (id = 1),
     name TEXT NOT NULL DEFAULT '',
     avatar TEXT
   );
   CREATE TABLE IF NOT EXISTS settings (
     id INTEGER PRIMARY KEY CHECK (id = 1),
     auto_lock_minutes INTEGER NOT NULL DEFAULT 3,
     diary_font TEXT NOT NULL DEFAULT 'script',
     export_columns INTEGER NOT NULL DEFAULT 3
   );
   CREATE TABLE IF NOT EXISTS entries (
     date TEXT PRIMARY KEY,
     content TEXT NOT NULL,
     updated_at TEXT NOT NULL
   );
   INSERT OR IGNORE INTO profile (id) VALUES (1);
   INSERT OR IGNORE INTO settings (id) VALUES (1);`,
]

export function migrate(db: Db): void {
  const current = db.pragma('user_version', { simple: true }) as number
  if (current >= MIGRATIONS.length) return
  db.transaction(() => {
    for (let version = current; version < MIGRATIONS.length; version++) {
      db.exec(MIGRATIONS[version])
    }
    db.pragma(`user_version = ${MIGRATIONS.length}`)
  })()
}

export function getProfile(db: Db): Profile {
  const row = db.prepare('SELECT name, avatar FROM profile WHERE id = 1').get() as {
    name: string
    avatar: string | null
  }
  return { name: row.name, avatar: row.avatar ? JSON.parse(row.avatar) : null }
}

export function setProfile(db: Db, p: Profile): void {
  db.prepare('UPDATE profile SET name = ?, avatar = ? WHERE id = 1').run(
    p.name,
    p.avatar ? JSON.stringify(p.avatar) : null,
  )
}

export function getSettings(db: Db): Settings {
  const row = db
    .prepare(
      'SELECT auto_lock_minutes AS autoLockMinutes, diary_font AS diaryFont, export_columns AS exportColumns FROM settings WHERE id = 1',
    )
    .get() as Settings
  return { ...row }
}

export function setSettings(db: Db, s: Partial<Settings>): void {
  const next = { ...getSettings(db), ...s }
  db.prepare(
    'UPDATE settings SET auto_lock_minutes = ?, diary_font = ?, export_columns = ? WHERE id = 1',
  ).run(next.autoLockMinutes, next.diaryFont, next.exportColumns)
}

export function listEntryDates(db: Db, month: string): string[] {
  const rows = db
    .prepare("SELECT date FROM entries WHERE date LIKE ? || '-%' ORDER BY date")
    .all(month) as { date: string }[]
  return rows.map((r) => r.date)
}

export function listEntryMonths(db: Db): string[] {
  const rows = db
    .prepare('SELECT DISTINCT substr(date, 1, 7) AS month FROM entries ORDER BY month')
    .all() as { month: string }[]
  return rows.map((r) => r.month)
}

export function getEntry(db: Db, date: string): DocJson | null {
  const row = db.prepare('SELECT content FROM entries WHERE date = ?').get(date) as
    | { content: string }
    | undefined
  return row ? JSON.parse(row.content) : null
}

export function saveEntry(db: Db, date: string, doc: DocJson | null): void {
  if (isEmptyDoc(doc)) {
    db.prepare('DELETE FROM entries WHERE date = ?').run(date)
    return
  }
  db.prepare(
    `INSERT INTO entries (date, content, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at`,
  ).run(date, JSON.stringify(doc), new Date().toISOString())
}

export function getEntriesBetween(db: Db, from: string, to: string): EntryRow[] {
  const rows = db
    .prepare('SELECT date, content FROM entries WHERE date BETWEEN ? AND ? ORDER BY date')
    .all(from, to) as { date: string; content: string }[]
  return rows.map((r) => ({ date: r.date, content: JSON.parse(r.content) }))
}
