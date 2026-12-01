import { join } from 'node:path'
import {
  checkHealth,
  damagedPath,
  listBackups,
  replaceDamaged,
  rescueNewerEntries,
} from './backups'
import { openEncrypted } from './cipher'
import type { Db } from './db'
import { openWithKey } from './vault'

const when = (dir: string, name: string): string => {
  const info = listBackups(dir).find((b) => b.name === name)
  return info ? new Date(info.createdAt).toLocaleString('uk-UA') : name
}

// Opens the database with a key already known to be right. A damaged file is replaced by the
// newest healthy copy (newer rows rescued from it); null only if nothing at all can be opened.
export function openVerified(
  dir: string,
  key: Buffer,
  now = new Date(),
): { db: Db; notice: string | null } | null {
  const file = join(dir, 'diary.db')
  const probe = openEncrypted(file, key)
  const health = probe ? checkHealth(probe) : 'damaged'
  probe?.close()

  let notice: string | null = null
  if (health === 'damaged') {
    const swap = replaceDamaged(dir, key, now)
    if (swap) {
      const restored = openEncrypted(file, key)
      const rescued = restored
        ? rescueNewerEntries(damagedPath(dir, swap.damaged), key, restored)
        : 0
      restored?.close()
      notice =
        `Файл записів був пошкоджений. Відновлено резервну копію від ${when(dir, swap.restored)}` +
        (rescued ? `, а ще ${rescued} новіших днів урятовано з пошкодженого файлу` : '') +
        '. Пошкоджений файл збережено серед резервних копій.'
    } else if (!probe) {
      return null
    } else {
      notice =
        'Файл записів пошкоджений, а справної резервної копії немає. Записи відкрито як є: збережіть важливе через експорт.'
    }
  }

  const db = openWithKey(dir, key)
  return db ? { db, notice } : null
}
