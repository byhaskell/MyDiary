import { useState } from 'react'

export function RecoveryCodeView({ code }: { code: string }): React.JSX.Element {
  const [status, setStatus] = useState('')

  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(code).then(
      () => setStatus('Скопійовано'),
      () => setStatus('Не вдалося скопіювати, перепишіть код вручну'),
    )
  }

  const save = async (): Promise<void> => {
    const result = await window.diary.saveRecoveryCodeFile(code).catch(() => 'failed')
    if (result === 'saved') setStatus('Збережено у файл')
    if (result === 'failed') setStatus('Не вдалося зберегти файл')
  }

  return (
    <div className="recovery-code">
      <output className="recovery-code-value" aria-label="Код відновлення">
        {code}
      </output>
      <div className="recovery-code-actions">
        <button type="button" className="btn ghost" onClick={copy}>
          Скопіювати
        </button>
        <button type="button" className="btn ghost" onClick={save}>
          Зберегти у файл…
        </button>
        <span className="optional" role="status">
          {status}
        </span>
      </div>
    </div>
  )
}
