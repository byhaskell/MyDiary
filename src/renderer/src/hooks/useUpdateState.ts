import { useEffect, useState } from 'react'
import type { UpdateState } from '../../../shared/types'

export function useUpdateState(): UpdateState {
  const [state, setState] = useState<UpdateState>({ kind: 'idle' })
  useEffect(() => {
    window.diary.getUpdateState().then(setState)
    return window.diary.onUpdateState(setState)
  }, [])
  return state
}
