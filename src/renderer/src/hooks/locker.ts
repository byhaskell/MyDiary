type LockSteps = {
  idle: () => Promise<void>
  flush: () => Promise<void>
  lock: () => Promise<void>
  onLocked: () => void
}

export function createLocker(steps: LockSteps): () => Promise<void> {
  let locking = false
  return async () => {
    if (locking) return
    locking = true
    try {
      await steps.idle()
      // A failed final save must not keep the diary open.
      await steps.flush().catch(() => {})
      await steps.lock()
      steps.onLocked()
    } finally {
      locking = false
    }
  }
}
