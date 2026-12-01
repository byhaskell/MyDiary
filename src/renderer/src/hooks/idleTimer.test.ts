import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createIdleTimer } from './idleTimer'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('createIdleTimer', () => {
  it('fires after the given minutes without activity', () => {
    const onIdle = vi.fn()
    createIdleTimer(3, onIdle)
    vi.advanceTimersByTime(179_999)
    expect(onIdle).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onIdle).toHaveBeenCalledTimes(1)
  })

  it('poke postpones the timeout', () => {
    const onIdle = vi.fn()
    const timer = createIdleTimer(3, onIdle)
    vi.advanceTimersByTime(179_000)
    timer.poke()
    vi.advanceTimersByTime(179_000)
    expect(onIdle).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1_000)
    expect(onIdle).toHaveBeenCalledTimes(1)
  })

  it('stop cancels the timeout', () => {
    const onIdle = vi.fn()
    createIdleTimer(1, onIdle).stop()
    vi.advanceTimersByTime(120_000)
    expect(onIdle).not.toHaveBeenCalled()
  })
})
