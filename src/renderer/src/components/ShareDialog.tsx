import { useState } from 'react'
import { formatExportDate } from '../../../shared/dates'
import type { ShareFormat, ShareResult } from '../../../shared/types'

const FORMATS: { value: ShareFormat; label: string; hint: string }[] = [
  { value: 'pdf', label: 'PDF', hint: 'Для друку й надсилання' },
  { value: 'docx', label: 'DOCX', hint: 'Відкривається у Word' },
  { value: 'png', label: 'Картинка', hint: 'Для месенджерів' },
]

const MESSAGES: Record<Exclude<ShareResult, 'cancelled'>, { ok: boolean; text: string }> = {
  saved: { ok: true, text: 'Збережено' },
  empty: { ok: false, text: 'Цей день порожній' },
  'too-long': { ok: false, text: 'Запис задовгий для картинки, оберіть PDF' },
}

type Props = {
  date: string
  onShare: (format: ShareFormat) => Promise<ShareResult>
  onClose: () => void
}

export function ShareDialog({ date, onShare, onClose }: Props): React.JSX.Element {
  const [format, setFormat] = useState<ShareFormat>('pdf')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)

  const save = async (): Promise<void> => {
    setBusy(true)
    setStatus(null)
    try {
      const result = await onShare(format)
      if (result !== 'cancelled') setStatus(MESSAGES[result])
    } catch {
      setStatus({ ok: false, text: 'Не вдалося зберегти файл. Спробуйте іншу папку.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="scrim">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="share-title">
        <h2 id="share-title">Поділитись записом {formatExportDate(date)}</h2>
        <p className="optional" style={{ marginTop: -8 }}>
          Збережіть цей день у файл, а далі надішліть його, кому захочете. Файл не зашифрований.
        </p>
        <h3>Формат</h3>
        <div className="formats share-formats">
          {FORMATS.map((f) => (
            <label key={f.value} className="fmt">
              <input
                type="radio"
                name="share-format"
                checked={format === f.value}
                onChange={() => setFormat(f.value)}
              />
              <span>
                {f.label}
                <small>{f.hint}</small>
              </span>
            </label>
          ))}
        </div>
        <div className="modal-actions">
          <span className={status?.ok === false ? 'status error' : 'status'} role="status">
            {status?.text}
          </span>
          <button type="button" className="btn ghost" onClick={onClose}>
            Закрити
          </button>
          <button type="button" className="btn" disabled={busy} onClick={save}>
            {busy ? 'Зберігаю…' : 'Зберегти…'}
          </button>
        </div>
      </div>
    </div>
  )
}
