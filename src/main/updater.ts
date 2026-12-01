import { app, BrowserWindow, ipcMain, net, shell } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { UpdateState } from '../shared/types'
import { isNewerVersion } from '../shared/version'

const REPO = 'byhaskell/Tainopys'
const DOWNLOAD_PAGE = `https://github.com/${REPO}/releases/latest`
// macOS only installs updates for signed apps, so there the user downloads the new dmg.
const selfInstall = process.platform !== 'darwin'

let state: UpdateState = { kind: 'idle' }

function publish(next: UpdateState): void {
  state = next
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send('diary:update-state', state)
}

async function checkLatestRelease(): Promise<void> {
  const res = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`)
  if (!res.ok) throw new Error(`GitHub ${res.status}`)
  const { tag_name: tag } = (await res.json()) as { tag_name: string }
  publish(
    isNewerVersion(tag, app.getVersion())
      ? { kind: 'available', version: tag.replace(/^v/, '') }
      : { kind: 'latest' },
  )
}

export async function checkForUpdates(): Promise<void> {
  if (!app.isPackaged || state.kind === 'downloading' || state.kind === 'ready') return
  publish({ kind: 'checking' })
  try {
    if (!selfInstall) await checkLatestRelease()
    // Resolves null without events when updates are unsupported (e.g. Linux outside an AppImage).
    else if (!(await autoUpdater.checkForUpdates())) publish({ kind: 'idle' })
  } catch {
    publish({ kind: 'error' })
  }
}

export function registerUpdater(): void {
  autoUpdater.autoDownload = selfInstall
  autoUpdater.autoInstallOnAppQuit = selfInstall
  autoUpdater.on('update-available', (info) =>
    publish({ kind: 'downloading', version: info.version }),
  )
  autoUpdater.on('update-not-available', () => publish({ kind: 'latest' }))
  autoUpdater.on('update-downloaded', (info) => publish({ kind: 'ready', version: info.version }))
  autoUpdater.on('error', () => publish({ kind: 'error' }))

  ipcMain.handle('diary:getUpdateState', () => state)
  ipcMain.handle('diary:checkForUpdates', () => checkForUpdates())
  ipcMain.handle('diary:openDownloadPage', () => shell.openExternal(DOWNLOAD_PAGE))
  ipcMain.handle('diary:installUpdate', () => {
    if (state.kind === 'ready') autoUpdater.quitAndInstall()
  })
}
