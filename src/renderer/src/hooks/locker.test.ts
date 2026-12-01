import { describe, expect, it, vi } from 'vitest'
import { createLocker } from './locker'

describe('createLocker', () => {
  it('waits for inserts, then flushes, then locks', async () => {
    const order: string[] = []
    const lock = createLocker({
      idle: async () => {
        order.push('idle')
      },
      flush: async () => {
        order.push('flush')
      },
      lock: async () => {
        order.push('lock')
      },
      onLocked: () => order.push('locked'),
    })
    await lock()
    expect(order).toEqual(['idle', 'flush', 'lock', 'locked'])
  })

  it('still locks when the final save fails and can lock again later', async () => {
    const lockApi = vi.fn(async () => {})
    const onLocked = vi.fn()
    const lock = createLocker({
      idle: async () => {},
      flush: async () => {
        throw new Error('disk full')
      },
      lock: lockApi,
      onLocked,
    })
    await lock()
    await lock()
    expect(lockApi).toHaveBeenCalledTimes(2)
    expect(onLocked).toHaveBeenCalledTimes(2)
  })

  it('ignores a second request while locking', async () => {
    const lockApi = vi.fn(async () => {})
    const lock = createLocker({
      idle: async () => {},
      flush: async () => {},
      lock: lockApi,
      onLocked: () => {},
    })
    await Promise.all([lock(), lock()])
    expect(lockApi).toHaveBeenCalledTimes(1)
  })
})
