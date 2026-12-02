import { BrowserWindow, ipcMain } from 'electron'
import { loadRenderer, webPreferences } from '../renderer'

let job: string | null = null

export function registerPrintIpc(): void {
  ipcMain.handle('diary:getPrintJob', () => job)
}

// Resolves when the print page reports it is laid out; rejects if the page or its process fails.
function waitForPrintPage(win: BrowserWindow): Promise<void> {
  return new Promise((resolve, reject) => {
    const contents = win.webContents
    const cleanup = (): void => {
      ipcMain.removeListener('diary:print-done', onDone)
    }
    const fail = (reason: string): void => {
      cleanup()
      reject(new Error(reason))
    }
    const onDone = (e: Electron.IpcMainEvent, error?: string): void => {
      if (e.sender !== contents) return
      cleanup()
      if (error) reject(new Error(error))
      else resolve()
    }
    ipcMain.on('diary:print-done', onDone)
    contents.once('did-fail-load', (_e, _code, description) => fail(`load failed: ${description}`))
    contents.once('render-process-gone', (_e, details) => fail(`renderer gone: ${details.reason}`))
    contents.once('unresponsive', () => fail('renderer unresponsive'))
  })
}

async function withPrintPage<T>(
  html: string,
  width: number,
  use: (win: BrowserWindow) => Promise<T>,
): Promise<T> {
  const win = new BrowserWindow({ show: false, width, height: 800, webPreferences })
  job = html
  try {
    const ready = waitForPrintPage(win)
    await loadRenderer(win, 'print')
    await ready
    return await use(win)
  } finally {
    job = null
    win.destroy()
  }
}

export function renderPdf(html: string): Promise<Buffer> {
  return withPrintPage(html, 900, (win) =>
    win.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true }),
  )
}

const IMAGE_WIDTH = 900
// GPU textures stop at 16384 px; longer days are better shared as PDF.
const MAX_IMAGE_HEIGHT = 16000

export class TooLongForImage extends Error {}

export function renderPng(html: string): Promise<Buffer> {
  return withPrintPage(html, IMAGE_WIDTH, async (win) => {
    const height = Math.ceil(
      await win.webContents.executeJavaScript(
        "document.querySelector('.export').getBoundingClientRect().height",
      ),
    )
    if (height > MAX_IMAGE_HEIGHT) throw new TooLongForImage()
    win.setContentSize(IMAGE_WIDTH, height)
    await new Promise((resolve) => setTimeout(resolve, 300))
    return (await win.webContents.capturePage()).toPNG()
  })
}
