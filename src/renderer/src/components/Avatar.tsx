import type { Avatar as AvatarValue } from '../../../shared/types'

export const AVATAR_COLORS = ['#2F6B55', '#6B5B8E', '#B0603E', '#3E6C8E']

type Props = { name: string; avatar: AvatarValue | null; small?: boolean }

export function Avatar({ name, avatar, small }: Props): React.JSX.Element {
  const className = small ? 'avatar small' : 'avatar'
  if (avatar && 'photo' in avatar) {
    return (
      <span className={className}>
        <img src={avatar.photo} alt="" />
      </span>
    )
  }
  return (
    <span className={className} style={{ background: avatar?.color ?? AVATAR_COLORS[0] }}>
      {name.trim().charAt(0).toUpperCase()}
    </span>
  )
}
