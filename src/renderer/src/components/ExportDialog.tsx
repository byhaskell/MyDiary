import { useEffect, useMemo, useState } from 'react'
import { MONTHS_NOMINATIVE } from '../../../shared/dates'
import type { ExportColumns, ExportFormat, ExportSelection } from '../../../shared/types'

type Props = { today: string; defaultColumns: ExportColumns; onClose: () => void }

function entriesLabel(n: number): string {
  const last = n % 10
  const lastTwo = n % 100
  if (last === 1 && lastTwo !== 11) return `${n} день із записом`
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${n} дні із записами`
  return `${n} днів із записами`
}

export function ExportDialog({ today, defaultColumns, onClose }: Props): React.JSX.Element {
  const [kind, setKind] = useState<'months' | 'range'>('months')
  const [available, setAvailable] = useState<string[]>([])
  const [months, setMonths] = useState<string[]>([])
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`)
  const [to, setTo] = useState(today)
  const [format, setFormat] = useState<ExportFormat>('pdf')
  const [columns, setColumns] = useState<ExportColumns>(defaultColumns)
  const [count, setCount] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    window.diary.listEntryMonths().then((list) => {
      setAvailable(list)
      setMonths(list.slice(-1))
    })
  }, [])

  const selection: ExportSelection = useMemo(
    () => (kind === 'months' ? { kind, months } : { kind, from, to }),
    [kind, months, from, to],
  )

  useEffect(() => {
    window.diary.countEntries(selection).then(setCount)
  }, [selection])

  const manyYears = new Set(available.map((m) => m.slice(0, 4))).size > 1
  const monthLabel = (m: string): string =>
    `${MONTHS_NOMINATIVE[Number(m.slice(5)) - 1]}${manyYears ? ` ${m.slice(0, 4)}` : ''}`

  const toggleMonth = (m: string): void =>
    setMonths((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]))

  const run = async (): Promise<void> => {
    setBusy(true)
    setStatus(null)
    try {
      const result = await window.diary.exportEntries({ selection, format, columns })
      if (result === 'saved') setStatus({ ok: true, text: 'Збережено' })
      if (result === 'empty') setStatus({ ok: false, text: 'За обраний період записів немає' })
    } catch {
      setStatus({ ok: false, text: 'Не вдалося зберегти файл. Спробуйте іншу папку.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="scrim">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="export-title">
        <h2 id="export-title">Експорт записів</h2>

        <h3>Що експортувати</h3>
        <div className="seg">
          <button type="button" aria-pressed={kind === 'months'} onClick={() => setKind('months')}>
            Місяці
          </button>
          <button type="button" aria-pressed={kind === 'range'} onClick={() => setKind('range')}>
            Період
          </button>
        </div>
        {kind === 'months' ? (
          available.length ? (
            <div className="months">
              {available.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={months.includes(m)}
                  onClick={() => toggleMonth(m)}
                >
                  {monthLabel(m)}
                </button>
              ))}
            </div>
          ) : (
            <p className="summary">Записів ще немає.</p>
          )
        ) : (
          <div className="range">
            <input
              className="input"
              type="date"
              aria-label="Від"
              value={from}
              max={today}
              onChange={(e) => setFrom(e.target.value)}
            />
            <span>—</span>
            <input
              className="input"
              type="date"
              aria-label="До"
              value={to}
              max={today}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
        )}

        <h3>Формат</h3>
        <div className="formats">
          <label className="fmt">
            <input
              type="radio"
              name="fmt"
              checked={format === 'pdf'}
              onChange={() => setFormat('pdf')}
            />
            <span>
              PDF<small>Для читання й друку</small>
            </span>
          </label>
          <label className="fmt">
            <input
              type="radio"
              name="fmt"
              checked={format === 'docx'}
              onChange={() => setFormat('docx')}
            />
            <span>
              DOCX<small>Відкривається у Word</small>
            </span>
          </label>
        </div>

        <h3>Колонки на сторінці</h3>
        <div className="seg">
          {([1, 3] as const).map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={columns === n}
              onClick={() => setColumns(n)}
            >
              {n === 1 ? 'Одна' : 'Три, як у Word'}
            </button>
          ))}
        </div>

        <p className="summary">
          {count === null
            ? ' '
            : count === 0
              ? 'За обраний період записів немає'
              : `${entriesLabel(count)}, від старіших до новіших. Кожен день з нової сторінки.`}
        </p>

        <div className="modal-actions">
          <span className={status?.ok === false ? 'status error' : 'status'} role="status">
            {status?.text}
          </span>
          <button type="button" className="btn ghost" onClick={onClose}>
            Закрити
          </button>
          <button type="button" className="btn" disabled={busy || !count} onClick={run}>
            {busy ? 'Експортую…' : 'Експортувати'}
          </button>
        </div>
      </div>
    </div>
  )
}
