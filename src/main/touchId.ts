import { safeStorage, systemPreferences } from 'electron'
import { readVault, writeVault } from './vault'

export function touchIdAvailable(): boolean {
  return (
    process.platform === 'darwin' &&
    systemPreferences.canPromptTouchID() &&
    safeStorage.isEncryptionAvailable()
  )
}

export function enableTouchId(dir: string, key: Buffer): void {
  const touchId = safeStorage.encryptString(key.toString('hex')).toString('base64')
  writeVault(dir, { ...readVault(dir), touchId })
}

export function disableTouchId(dir: string): void {
  writeVault(dir, { ...readVault(dir), touchId: null })
}

export async function unlockKeyWithTouchId(dir: string): Promise<Buffer | null> {
  const { touchId } = readVault(dir)
  if (!touchId) return null
  try {
    // macOS shows: "Tainopys is trying to <reason>"
    await systemPreferences.promptTouchID('відкрити Тайнопис')
  } catch {
    return null
  }
  try {
    return Buffer.from(safeStorage.decryptString(Buffer.from(touchId, 'base64')), 'hex')
  } catch {
    return null
  }
}
