import { useState } from 'react'
import { type ImportResult, importSummary } from '../import/runImport'

type Props = {
  importing: boolean
  runImport: (
    paths: string[],
    onProgress: (done: number, total: number) => void,
  ) => Promise<ImportResult>
}

export function ImportSection({ importing, runImport }: Props): React.JSX.Element {
  const [progress, setProgress] = useState<string | null>(null)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)

  const start = async (): Promise<void> => {
    setResult(null)
    setProgress('Обираю файли…')
    try {
      const paths = await window.diary.pickDocxFiles()
      if (!paths) return
      setProgress(`Переношу 0 з ${paths.length}…`)
      const r = await runImport(paths, (done, total) => setProgress(`Переношу ${done} з ${total}…`))
      setResult({ ok: r.failedFiles.length === 0, text: importSummary(r) })
    } catch {
      setResult({
        ok: false,
        text: 'Перенесення перервалось. Уже перенесені дні збережено, повторний запуск їх не задвоїть.',
      })
    } finally {
      setProgress(null)
    }
  }

  return (
    <div className="import-box">
      <p className="optional import-note">
        Файли .docx з Word. Дата дня береться з рядка на кшталт «01.12.2026» або з назви файлу. Якщо
        в дні вже є запис, текст із Word додається в кінець.
      </p>
      <button
        type="button"
        className="btn ghost"
        disabled={progress !== null || importing}
        onClick={start}
      >
        {progress ?? 'Обрати файли…'}
      </button>
      {result && <p className={result.ok ? 'success' : 'error'}>{result.text}</p>}
    </div>
  )
}
