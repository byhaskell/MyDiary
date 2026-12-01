import { useUpdateState } from '../hooks/useUpdateState'

export function UpdateBanner({ onRestart }: { onRestart: () => void }): React.JSX.Element | null {
  const update = useUpdateState()
  if (update.kind === 'available') {
    return (
      <div className="update-banner">
        Доступна версія {update.version}
        <button type="button" className="btn ghost" onClick={() => window.diary.openDownloadPage()}>
          Завантажити
        </button>
      </div>
    )
  }
  if (update.kind === 'ready') {
    return (
      <div className="update-banner">
        Версію {update.version} завантажено
        <button type="button" className="btn ghost" onClick={onRestart}>
          Перезапустити й оновити
        </button>
      </div>
    )
  }
  return null
}
