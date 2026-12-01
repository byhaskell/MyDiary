import { useCallback, useEffect, useState } from 'react'
import type { BackupInfo } from '../../../shared/types'

const REASONS: Record<string, string> = {
  daily: 'щоденна',
  manual: 'вручну',
  'before-import': 'перед перенесенням з Word',
  'before-restore': 'перед відновленням',
  'before-update': 'перед оновленням',
  damaged: 'пошкоджений файл, збережено про всяк випадок',
}

const when = (iso: string): string =>
  new Date(iso).toLocaleString('uk-UA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

type Props = { restoreBackup: (name: string) => Promise<boolean> }

export function BackupsSection({ restoreBackup }: Props): React.JSX.Element {
  const [backups, setBackups] = useState<BackupInfo[]>([])
  const [showAll, setShowAll] = useState(false)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)

  const refresh = useCallback(() => window.diary.listBackups().then(setBackups), [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const backupNow = async (): Promise<void> => {
    setBusy(true)
    await window.diary
      .backupNow('manual')
      .then(() => setStatus({ ok: true, text: 'Копію збережено' }))
      .catch(() => setStatus({ ok: false, text: 'Не вдалося зберегти копію' }))
    setBusy(false)
    refresh()
  }

  const restore = async (name: string): Promise<void> => {
    setBusy(true)
    const ok = await restoreBackup(name).catch(() => false)
    setBusy(false)
    setConfirming(null)
    setStatus(
      ok
        ? { ok: true, text: 'Відновлено. Стан до відновлення теж збережено як копію.' }
        : { ok: false, text: 'Ця копія пошкоджена, записи не змінено.' },
    )
    refresh()
  }

  const shown = showAll ? backups : backups.slice(0, 5)

  return (
    <div className="import-box">
      <p className="optional import-note">
        Зашифровані копії всіх записів робляться щодня, а також перед перенесенням з Word,
        оновленням і відновленням. Зберігаються останні 30.
      </p>
      <button type="button" className="btn ghost" disabled={busy} onClick={backupNow}>
        Зберегти копію зараз
      </button>
      {status && <p className={status.ok ? 'success' : 'error'}>{status.text}</p>}
      {shown.length > 0 && (
        <ul className="history-list" style={{ width: '100%' }}>
          {shown.map((b) => (
            <li key={b.name} className="history-item">
              <div>
                {when(b.createdAt)}
                <small>{REASONS[b.reason] ?? b.reason}</small>
              </div>
              {b.reason === 'damaged' ? null : confirming === b.name ? (
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => restore(b.name)}
                >
                  Так, відновити
                </button>
              ) : (
                <button
                  type="button"
                  className="btn ghost"
                  disabled={busy}
                  onClick={() => setConfirming(b.name)}
                >
                  Відновити
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {backups.length > 5 && !showAll && (
        <button
          type="button"
          className="link-btn"
          style={{ marginTop: 0 }}
          onClick={() => setShowAll(true)}
        >
          Показати всі ({backups.length})
        </button>
      )}
    </div>
  )
}
