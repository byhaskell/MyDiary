import { useEffect, useState } from 'react'
import { formatExportDate } from '../../../shared/dates'
import type { VersionInfo } from '../../../shared/types'

type Props = { date: string; onRestore: (id: number) => Promise<void>; onClose: () => void }

const time = (iso: string): string =>
  new Date(iso).toLocaleString('uk-UA', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })

export function HistoryDialog({ date, onRestore, onClose }: Props): React.JSX.Element {
  const [versions, setVersions] = useState<VersionInfo[] | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    window.diary.listVersions(date).then(setVersions)
  }, [date])

  const restore = async (id: number): Promise<void> => {
    setBusy(true)
    await onRestore(id)
    onClose()
  }

  return (
    <div className="scrim">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="history-title">
        <h2 id="history-title">Історія {formatExportDate(date)}</h2>
        <p className="optional" style={{ marginTop: -8 }}>
          Попередні варіанти цього дня зберігаються самі, щойно текст чи картинка зникають або минає
          10 хвилин роботи. Відновлення не стирає поточний варіант, він теж потрапить сюди.
        </p>
        {versions === null ? null : versions.length === 0 ? (
          <p className="summary">Попередніх варіантів цього дня ще немає.</p>
        ) : (
          <ul className="history-list">
            {versions.map((v) => (
              <li key={v.id} className="history-item">
                <div>
                  <small>{time(v.savedAt)}</small>
                  <span className="history-preview">{v.preview || 'Лише картинки'}</span>
                </div>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={busy}
                  onClick={() => restore(v.id)}
                >
                  Відновити
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>
            Закрити
          </button>
        </div>
      </div>
    </div>
  )
}
