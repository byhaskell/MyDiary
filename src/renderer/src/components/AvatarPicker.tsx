import { useRef } from 'react'
import type { Avatar } from '../../../shared/types'
import { compressImage } from '../editor/images'
import { AVATAR_COLORS } from './Avatar'

type Props = { name: string; value: Avatar | null; onChange: (a: Avatar | null) => void }

export function AvatarPicker({ name, value, onChange }: Props): React.JSX.Element {
  const fileInput = useRef<HTMLInputElement>(null)
  const letter = name.trim().charAt(0).toUpperCase()
  const photo = value && 'photo' in value ? value.photo : null

  const pickFile = async (file: File | undefined): Promise<void> => {
    if (!file) return
    const { src } = await compressImage(file, 256)
    onChange({ photo: src })
  }

  return (
    <fieldset className="avatars" style={{ border: 0, padding: 0, margin: 0 }}>
      {AVATAR_COLORS.map((color) => (
        <button
          key={color}
          type="button"
          className="avatar"
          style={{ background: color }}
          aria-pressed={value !== null && 'color' in value && value.color === color}
          aria-label="Колір аватара"
          onClick={() => onChange({ color })}
        >
          {letter}
        </button>
      ))}
      <button
        type="button"
        className={photo ? 'avatar' : 'avatar upload'}
        aria-pressed={photo !== null}
        title="Обрати фото"
        onClick={() => fileInput.current?.click()}
      >
        {photo ? <img src={photo} alt="" /> : '+'}
      </button>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => pickFile(e.target.files?.[0])}
      />
    </fieldset>
  )
}
