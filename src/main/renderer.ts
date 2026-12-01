import { join } from 'node:path'
import { is } from '@electron-toolkit/utils'
import type { BrowserWindow, WebPreferences } from 'electron'

export const webPreferences: WebPreferences = {
  preload: join(__dirname, '../preload/index.js'),
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  spellcheck: false,
}

export function loadRenderer(win: BrowserWindow, hash?: string): Promise<void> {
  if (is.dev && process.env.ELECTRON_RENDERER_URL) {
    return win.loadURL(
      hash ? `${process.env.ELECTRON_RENDERER_URL}#${hash}` : process.env.ELECTRON_RENDERER_URL,
    )
  }
  return win.loadFile(join(__dirname, '../renderer/index.html'), hash ? { hash } : undefined)
}
