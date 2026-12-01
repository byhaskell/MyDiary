import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { FingerprintIcon, LockIcon } from '../components/icons'

type Props = { touchIdEnabled: boolean; onUnlocked: () => void }

export function Lock({ touchIdEnabled, onUnlocked }: Props): React.JSX.Element {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    input.current?.focus()
  }, [])

  const tryTouchId = useCallback(async () => {
    const ok = await window.diary.unlockWithTouchId().catch(() => false)
    if (ok) onUnlocked()
  }, [onUnlocked])

  useEffect(() => {
    if (touchIdEnabled) tryTouchId()
  }, [touchIdEnabled, tryTouchId])

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    setBusy(true)
    const ok = await window.diary.unlockWithPassword(password).catch(() => false)
    setBusy(false)
    if (ok) return onUnlocked()
    setError('Невірний пароль.')
    setPassword('')
  }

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
      </div>
    </div>
  )
}
