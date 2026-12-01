import { useCallback, useEffect, useState } from 'react'
import type { AppStatus } from '../../shared/types'
import { Diary } from './screens/Diary'
import { Lock } from './screens/Lock'
import { Setup } from './screens/Setup'

type Stage = 'loading' | 'setup' | 'locked' | 'diary'

export default function App(): React.JSX.Element | null {
  const [stage, setStage] = useState<Stage>('loading')
  const [status, setStatus] = useState<AppStatus | null>(null)

  const showLock = useCallback(async () => {
    const s = await window.diary.getStatus()
    setStatus(s)
    setStage(s.initialized ? 'locked' : 'setup')
  }, [])

  useEffect(() => {
    showLock()
  }, [showLock])

  const unlocked = useCallback(() => setStage('diary'), [])

  if (stage === 'loading' || !status) return null
  if (stage === 'setup')
    return <Setup touchIdAvailable={status.touchIdAvailable} onDone={unlocked} />
  if (stage === 'locked')
    return (
      <Lock
        touchIdEnabled={status.touchIdEnabled}
        recoveryCodeSet={status.recoveryCodeSet}
        onUnlocked={unlocked}
      />
    )
  return <Diary onLocked={showLock} />
}
