import { readFile, stat, writeFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { formatExportDate } from '../shared/dates'
import type {
  DocJson,
  EntryRow,
  ExportRequest,
  ExportResult,
  ExportSelection,
  ImportFile,
  Profile,
  Settings,
} from '../shared/types'
import * as db from './db'
import { docxToHtml } from './docxImport'
import { buildDocx } from './export/docx'
import { buildExportHtml } from './export/html'
import { registerPrintIpc, renderPdf } from './export/pdf'
import { selectEntries, selectionBounds } from './export/select'
import { linuxScreenLockWatched } from './screenLock'
import { getDb, getKey, lock, setSession } from './session'
import { disableTouchId, enableTouchId, touchIdAvailable, unlockKeyWithTouchId } from './touchId'
import {
  changePassword,
  createVault,
  openWithKey,
  openWithPassword,
  readVault,
  vaultExists,
} from './vault'

const IMAGE_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
}

async function readImageFile(url: string): Promise<string | null> {
  try {
    const path = fileURLToPath(url)
    const type = IMAGE_TYPES[extname(path).toLowerCase()]
    if (!type) return null
    return `data:${type};base64,${(await readFile(path)).toString('base64')}`
  } catch {
    return null
  }
}

function entriesFor(sel: ExportSelection): EntryRow[] {
  if (sel.kind === 'months' && sel.months.length === 0) return []
  const { from, to } = selectionBounds(sel)
  return selectEntries(db.getEntriesBetween(getDb(), from, to), sel)
}

async function exportEntries(req: ExportRequest): Promise<ExportResult> {
  const entries = entriesFor(req.selection)
  if (!entries.length) return 'empty'
  const { name } = db.getProfile(getDb())
  const { diaryFont } = db.getSettings(getDb())
  const first = formatExportDate(entries[0].date)
  const last = formatExportDate(entries[entries.length - 1].date)
  const fileName = `Тайнопис ${first === last ? first : `${first}–${last}`}.${req.format}`
  const options = {
    defaultPath: join(app.getPath('documents'), fileName),
    filters: [{ name: req.format.toUpperCase(), extensions: [req.format] }],
  }
  const parent = BrowserWindow.getFocusedWindow()
  const { canceled, filePath } = parent
    ? await dialog.showSaveDialog(parent, options)
    : await dialog.showSaveDialog(options)
  if (canceled || !filePath) return 'cancelled'

  const input = { name, entries, columns: req.columns, font: diaryFont }
  const data =
    req.format === 'pdf' ? await renderPdf(buildExportHtml(input)) : await buildDocx(input)
  await writeFile(filePath, data)
  db.setSettings(getDb(), { exportColumns: req.columns })
  return 'saved'
}

async function readDocx(path: string): Promise<ImportFile> {
  const name = basename(path)
  try {
    const [info, data] = await Promise.all([stat(path), readFile(path)])
    return { name, modifiedYear: info.mtime.getFullYear(), html: await docxToHtml(data) }
  } catch {
    return { name, modifiedYear: new Date().getFullYear(), html: null }
  }
}

// The renderer may only read back files the user has just picked in the dialog.
const pickedDocx = new Set<string>()

async function pickDocxFiles(): Promise<string[] | null> {
  getDb()
  const options = {
    title: 'Оберіть файли Word із записами',
    properties: ['openFile', 'multiSelections'] as ('openFile' | 'multiSelections')[],
    filters: [{ name: 'Word', extensions: ['docx'] }],
  }
  const parent = BrowserWindow.getFocusedWindow()
  const { canceled, filePaths } = parent
    ? await dialog.showOpenDialog(parent, options)
    : await dialog.showOpenDialog(options)
  if (canceled) return null
  pickedDocx.clear()
  for (const path of filePaths) pickedDocx.add(path)
  return filePaths
}

async function readDocxFile(path: string): Promise<ImportFile> {
  if (!pickedDocx.has(path)) throw new Error('file was not picked')
  getDb()
  return readDocx(path)
}

const handle = (method: string, fn: (...args: never[]) => unknown): void => {
  ipcMain.handle(`diary:${method}`, (_e, ...args) => fn(...(args as never[])))
}

export function registerIpc(): void {
  const dir = app.getPath('userData')

  handle('getStatus', () => {
    const initialized = vaultExists(dir)
    return {
      initialized,
      touchIdAvailable: touchIdAvailable(),
      touchIdEnabled: initialized && touchIdAvailable() && readVault(dir).touchId !== null,
      screenLockWatched: process.platform !== 'linux' || linuxScreenLockWatched(),
      version: app.getVersion(),
    }
  })

  handle('setup', async (input: { profile: Profile; password: string; enableTouchId: boolean }) => {
    if (vaultExists(dir)) throw new Error('already initialized')
    const { db: created, key } = await createVault(dir, input.password)
    db.setProfile(created, input.profile)
    if (input.enableTouchId && touchIdAvailable()) enableTouchId(dir, key)
    setSession(created, key)
  })

  handle('unlockWithPassword', async (password: string) => {
    const opened = await openWithPassword(dir, password)
    if (!opened) return false
    setSession(opened.db, opened.key)
    return true
  })

  handle('unlockWithTouchId', async () => {
    const key = await unlockKeyWithTouchId(dir)
    const opened = key && openWithKey(dir, key)
    if (!key || !opened) return false
    setSession(opened, key)
    return true
  })

  handle('lock', () => lock())

  handle('getProfile', () => db.getProfile(getDb()))
  handle('setProfile', (p: Profile) => db.setProfile(getDb(), p))
  handle('getSettings', () => db.getSettings(getDb()))
  handle('setSettings', (s: Partial<Settings>) => db.setSettings(getDb(), s))

  handle('setTouchId', (enabled: boolean) => {
    if (enabled && touchIdAvailable()) enableTouchId(dir, getKey())
    else disableTouchId(dir)
  })

  handle('changePassword', async (current: string, next: string) => {
    const key = await changePassword(dir, getDb(), current, next)
    if (!key) return false
    if (readVault(dir).touchId) enableTouchId(dir, key)
    setSession(getDb(), key)
    return true
  })

  handle('listEntryDates', (month: string) => db.listEntryDates(getDb(), month))
  handle('listEntryMonths', () => db.listEntryMonths(getDb()))
  handle('getEntry', (date: string) => db.getEntry(getDb(), date))
  handle('saveEntry', (date: string, doc: DocJson | null) => db.saveEntry(getDb(), date, doc))

  handle('countEntries', (sel: ExportSelection) => entriesFor(sel).length)
  handle('exportEntries', exportEntries)
  registerPrintIpc()

  handle('pickDocxFiles', pickDocxFiles)
  handle('readDocxFile', readDocxFile)
  handle('readImageFiles', (urls: string[]) => Promise.all(urls.map(readImageFile)))
}
