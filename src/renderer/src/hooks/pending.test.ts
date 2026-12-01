import { describe, expect, it } from 'vitest'
import { createPending } from './pending'

describe('createPending', () => {
  it('idle waits for every tracked task', async () => {
    const pending = createPending()
    const order: string[] = []
    let finish: () => void = () => {}
    pending.track(
      new Promise<void>((r) => {
        finish = r
      }).then(() => {
        order.push('insert')
      }),
    )
    const idle = pending.idle().then(() => order.push('idle'))
    await Promise.resolve()
    expect(order).toEqual([])
    finish()
    await idle
    expect(order).toEqual(['insert', 'idle'])
  })

  it('idle resolves even if a task fails', async () => {
    const pending = createPending()
    pending.track(Promise.reject(new Error('bad image')))
    await expect(pending.idle()).resolves.toBeUndefined()
  })
})
