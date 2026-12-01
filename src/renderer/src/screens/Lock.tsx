import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { FingerprintIcon, LockIcon } from '../components/icons'
import { RecoverAccess } from './RecoverAccess'

export const UNOPENABLE =
  'Записи не вдалося відкрити: файл пошкоджено, а справних резервних копій немає. Нічого не видалено.'

type Props = { touchIdEnabled: boolean; recoveryCodeSet: boolean; onUnlocked: () => void }

export function Lock({ touchIdEnabled, recoveryCodeSet, onUnlocked }: Props): React.JSX.Element {
  const [recovering, setRecovering] = useState(false)
  const [forgot, setForgot] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    input.current?.focus()
  }, [])

  const tryTouchId = useCallback(async () => {
    const result = await window.diary.unlockWithTouchId().catch(() => 'wrong' as const)
    if (result === 'ok') onUnlocked()
    if (result === 'unopenable') setError(UNOPENABLE)
  }, [onUnlocked])

  useEffect(() => {
    if (touchIdEnabled) tryTouchId()
  }, [touchIdEnabled, tryTouchId])

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    setBusy(true)
    const result = await window.diary
      .unlockWithPassword(password)
      .catch(() => 'unopenable' as const)
    setBusy(false)
    if (result === 'ok') return onUnlocked()
    setError(result === 'wrong' ? 'Невірний пароль.' : UNOPENABLE)
    setPassword('')
  }

  if (recovering)
    return <RecoverAccess onUnlocked={onUnlocked} onBack={() => setRecovering(false)} />

  return (
    <div className="centered">
      <div className="lock-box">
        <div className="lock-mark" style={{ color: '#fff' }}>
          <LockIcon size={26} />
        </div>
        <h1>Тайнопис заблоковано</h1>
        <p>Щоб продовжити, підтвердьте, що це ви.</p>
        {touchIdEnabled && (
          <>
            <button type="button" className="touch" onClick={tryTouchId}>
              <FingerprintIcon />
              Відкрити з Touch ID
            </button>
            <div className="or">або введіть пароль</div>
          </>
        )}
        <form className="pw-row" onSubmit={submit}>
          <input
            ref={input}
            className="input"
            type="password"
            placeholder="Пароль"
            aria-label="Пароль"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button className="btn" type="submit" disabled={busy || !password}>
            {busy ? '…' : 'Відкрити'}
          </button>
        </form>
        {error && <p className="error">{error}</p>}
        <button
          type="button"
          className="link-btn"
          onClick={() => (recoveryCodeSet ? setRecovering(true) : setForgot(true))}
        >
          Забули пароль?
        </button>
        {forgot && (
          <p className="optional">
            Код відновлення для цих записів не створювали, тож без пароля їх не відкрити.
          </p>
        )}
      </div>
    </div>
  )
}
