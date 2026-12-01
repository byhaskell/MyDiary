import Database from 'better-sqlite3-multiple-ciphers'
import { beforeEach, describe, expect, it } from 'vitest'
import type { DocJson } from '../shared/types'
import {
  type Db,
  getEntriesBetween,
  getEntry,
  getProfile,
  getSettings,
  listEntryDates,
  listEntryMonths,
  migrate,
  saveEntry,
  setProfile,
  setSettings,
} from './db'

const doc = (text: string): DocJson => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})

let db: Db

beforeEach(() => {
  db = new Database(':memory:')
  migrate(db)
})

describe('db', () => {
  it('returns default profile and settings', () => {
    expect(getProfile(db)).toEqual({ name: '', avatar: null })
    expect(getSettings(db)).toEqual({ autoLockMinutes: 3, diaryFont: 'script', exportColumns: 3 })
  })

  it('stores profile and partial settings', () => {
    setProfile(db, { name: 'Ірина', avatar: { color: '#2F6B55' } })
    setSettings(db, { autoLockMinutes: 10 })
    expect(getProfile(db)).toEqual({ name: 'Ірина', avatar: { color: '#2F6B55' } })
    expect(getSettings(db)).toEqual({ autoLockMinutes: 10, diaryFont: 'script', exportColumns: 3 })
  })

  it('deletes the entry when saved empty', () => {
    saveEntry(db, '2026-11-28', doc('день'))
    saveEntry(db, '2026-11-28', { type: 'doc', content: [{ type: 'paragraph' }] })
    expect(getEntry(db, '2026-11-28')).toBeNull()
    saveEntry(db, '2026-11-27', doc('день'))
    saveEntry(db, '2026-11-27', null)
    expect(getEntry(db, '2026-11-27')).toBeNull()
  })

  it('lists entry dates of one month and distinct sorted months', () => {
    saveEntry(db, '2026-12-01', doc('a'))
    saveEntry(db, '2026-11-28', doc('b'))
    saveEntry(db, '2026-11-03', doc('c'))
    saveEntry(db, '2026-10-31', doc('d'))
    expect(listEntryDates(db, '2026-11')).toEqual(['2026-11-03', '2026-11-28'])
    expect(listEntryMonths(db)).toEqual(['2026-10', '2026-11', '2026-12'])
  })

  it('returns entries between dates inclusive and sorted', () => {
    saveEntry(db, '2026-11-30', doc('c'))
    saveEntry(db, '2026-11-01', doc('a'))
    saveEntry(db, '2026-11-15', doc('b'))
    saveEntry(db, '2026-12-01', doc('d'))
    const rows = getEntriesBetween(db, '2026-11-01', '2026-11-30')
    expect(rows.map((r) => r.date)).toEqual(['2026-11-01', '2026-11-15', '2026-11-30'])
    expect(rows[0].content).toEqual(doc('a'))
  })
})

describe('migrations', () => {
  it('records the schema version so later releases know what to upgrade', () => {
    expect(db.pragma('user_version', { simple: true })).toBe(1)
  })

  it('upgrades a database created before versioning without losing entries', () => {
    const old = new Database(':memory:')
    old.exec(`CREATE TABLE entries (date TEXT PRIMARY KEY, content TEXT NOT NULL, updated_at TEXT NOT NULL);
      INSERT INTO entries VALUES ('2026-11-01', '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"старе"}]}]}', 'x');`)
    migrate(old)
    expect(old.pragma('user_version', { simple: true })).toBe(1)
    expect(getEntry(old, '2026-11-01')).toEqual(doc('старе'))
    expect(getSettings(old).autoLockMinutes).toBe(3)
  })
})

describe('migrations from a newer release', () => {
  it('leaves a newer schema version untouched', () => {
    const newer = new Database(':memory:')
    migrate(newer)
    newer.pragma('user_version = 7')
    migrate(newer)
    expect(newer.pragma('user_version', { simple: true })).toBe(7)
  })
})
