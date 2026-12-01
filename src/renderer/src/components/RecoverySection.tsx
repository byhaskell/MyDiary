import { type FormEvent, useEffect, useState } from 'react'
import { RecoveryCodeView } from './RecoveryCodeView'

export function RecoverySection(): React.JSX.Element {
  const [hasCode, setHasCode] = useState<boolean | null>(null)
  const [asking, setAsking] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [code, setCode] = useState<string | null>(null)

  useEffect(() => {
    window.diary.getStatus().then((s) => setHasCode(s.recoveryCodeSet))
  }, [])

  const create = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const next = await window.diary.createRecoveryCode(password).catch(() => null)
    if (!next) return setError('Невірний пароль.')
    setError('')
    setPassword('')
    setAsking(false)
    setHasCode(true)
    setCode(next)
  }

  if (code) {
    return (
      <div className="import-box">
        <p className="optional import-note">
          Новий код замінює попередній. Збережіть його поза цим комп'ютером: більше він не
          показуватиметься.
        </p>
        <RecoveryCodeView code={code} />
      </div>
    )
  }

  return (
    <div className="import-box">
      <p className="optional import-note">
        {hasCode
          ? 'Код відновлення створено. Якщо його загублено, створіть новий — старий перестане діяти.'
          : 'Коду відновлення ще немає. Без нього забутий пароль означає втрату записів.'}
      </p>
      {asking ? (
        <form className="pw-row" onSubmit={create}>
          <input
            className="input"
            type="password"
            placeholder="Поточний пароль"
            aria-label="Поточний пароль для нового коду"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button className="btn" type="submit" disabled={!password}>
            Створити
          </button>
        </form>
      ) : (
        <button type="button" className="btn ghost" onClick={() => setAsking(true)}>
          {hasCode ? 'Створити новий код' : 'Створити код відновлення'}
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  )
}
