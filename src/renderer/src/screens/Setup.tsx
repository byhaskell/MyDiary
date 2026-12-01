import { type FormEvent, useState } from 'react'
import type { Avatar } from '../../../shared/types'
import { AVATAR_COLORS } from '../components/Avatar'
import { AvatarPicker } from '../components/AvatarPicker'

export const MIN_PASSWORD = 6

type Props = { touchIdAvailable: boolean; onDone: () => void }

export function Setup({ touchIdAvailable, onDone }: Props): React.JSX.Element {
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState<Avatar | null>({ color: AVATAR_COLORS[0] })
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [touchId, setTouchId] = useState(touchIdAvailable)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    if (!name.trim()) return setError('Вкажіть, як вас звати.')
    if (password.length < MIN_PASSWORD) return setError('Пароль має бути щонайменше 6 символів.')
    if (password !== repeat) return setError('Паролі не збігаються.')
    setError('')
    setBusy(true)
    try {
      await window.diary.setup({
        profile: { name: name.trim(), avatar },
        password,
        enableTouchId: touchId,
      })
      onDone()
    } catch {
      setBusy(false)
      setError('Не вдалося створити Тайнопис. Спробуйте ще раз.')
    }
  }

  return (
    <div className="centered">
      <form className="setup-card" onSubmit={submit}>
        <h1>Ваш Тайнопис</h1>
        <p className="lead">
          Записи зберігаються лише на цьому комп'ютері й зашифровані вашим паролем.
        </p>

        <div className="field">
          <label htmlFor="name">Як вас звати</label>
          <input
            id="name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="field">
          <span className="label">
            Аватар <span className="optional">— необов'язково</span>
          </span>
          <AvatarPicker name={name} value={avatar} onChange={setAvatar} />
        </div>

        <div className="field-pair">
          <div className="field">
            <label htmlFor="pw1">Пароль</label>
            <input
              id="pw1"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className="hint">Щонайменше 6 символів.</div>
          </div>

          <div className="field">
            <label htmlFor="pw2">Повторіть пароль</label>
            <input
              id="pw2"
              type="password"
              className="input"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
            />
          </div>
        </div>

        <div className="warning">
          Якщо забудете пароль, записи не відновити — ні вам, ні комусь іншому. Запишіть його в
          надійному місці.
        </div>

        {touchIdAvailable && (
          <label className="check">
            <input
              type="checkbox"
              checked={touchId}
              onChange={(e) => setTouchId(e.target.checked)}
            />
            <span>
              Входити з Touch ID
              <br />
              <small>Пароль усе одно знадобиться, якщо Touch ID не спрацює.</small>
            </span>
          </label>
        )}

        {error && <p className="error">{error}</p>}
        <button className="btn wide" type="submit" disabled={busy}>
          {busy ? 'Створюю Тайнопис…' : 'Почати'}
        </button>
      </form>
    </div>
  )
}
