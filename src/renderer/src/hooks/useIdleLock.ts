import { useEffect, useRef } from 'react'
import { createIdleTimer } from './idleTimer'

const ACTIVITY = ['mousemove', 'mousedown', 'keydown', 'wheel'] as const

export function useIdleLock(minutes: number, onIdle: () => void): void {
  const onIdleRef = useRef(onIdle)
  onIdleRef.current = onIdle

  useEffect(() => {
    const timer = createIdleTimer(minutes, () => onIdleRef.current())
    for (const type of ACTIVITY) window.addEventListener(type, timer.poke, { passive: true })
    return () => {
      timer.stop()
      for (const type of ACTIVITY) window.removeEventListener(type, timer.poke)
    }
  }, [minutes])
}
