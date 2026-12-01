import { type FormEvent, useState } from 'react'
import {
  hasCyrillic,
  normalizeRecoveryCode,
  RECOVERY_CODE_LENGTH,
} from '../../../shared/recoveryCode'
import { UNOPENABLE } from './Lock'
import { MIN_PASSWORD } from './Setup'

type Props = { onUnlocked: () => void; onBack: () => void }

export function RecoverAccess({ onUnlocked, onBack }: Props): React.JSX.Element {
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    if (password.length < MIN_PASSWORD)
      return setError('Новий пароль має бути щонайменше 6 символів.')
    if (password !== repeat) return setError('Паролі не збігаються.')
    setError('')
    setBusy(true)
    const result = await window.diary
      .recoverWithCode(code, password)
      .catch(() => 'unopenable' as const)
    setBusy(false)
    if (result === 'ok') return onUnlocked()
    setError(
      result === 'wrong'
        ? 'Код не підходить. Перевірте кожен символ і спробуйте ще раз.'
        : UNOPENABLE,
    )
  }

  return (
    <div className="centered">
      <form className="setup-card" onSubmit={submit}>
        <h1>Відновлення доступу</h1>
        <p className="lead">
          Введіть код відновлення, який ви зберегли під час першого запуску, і задайте новий пароль.
          Записи залишаться на місці.
        </p>
        <div className="field">
          <label htmlFor="code">Код відновлення</label>
          <input
            id="code"
            className="input recovery-input"
            placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
            autoComplete="off"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          {code && (
            <div className="hint">
              Розпізнано {normalizeRecoveryCode(code).length} з {RECOVERY_CODE_LENGTH} символів.
              {hasCyrillic(code) && ' Схоже, увімкнено українську розкладку, це враховано.'}
            </div>
          )}
        </div>
        <div className="field-pair">
          <div className="field">
            <label htmlFor="new1">Новий пароль</label>
            <input
              id="new1"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="new2">Повторіть пароль</label>
            <input
              id="new2"
              type="password"
              className="input"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
            />
          </div>
        </div>
        {error && <p className="error">{error}</p>}
        <button className="btn wide" type="submit" disabled={busy || !code || !password}>
          {busy ? 'Перевіряю код…' : 'Задати новий пароль і відкрити'}
        </button>
        <button type="button" className="link-btn" onClick={onBack}>
          Повернутися до входу
        </button>
      </form>
    </div>
  )
}
