import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAutosaver } from './autosave'
import type { DocJson } from './types'

const doc = (text: string): DocJson => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('createAutosaver', () => {
  it('debounces repeated changes into one save with the latest doc', async () => {
    const save = vi.fn(async () => {})
    const saver = createAutosaver(save, 500)
    saver.schedule('2026-11-28', doc('a'))
    await vi.advanceTimersByTimeAsync(300)
    saver.schedule('2026-11-28', doc('ab'))
    await vi.advanceTimersByTimeAsync(499)
    expect(save).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenCalledWith('2026-11-28', doc('ab'))
  })

  it('flush saves pending changes immediately', async () => {
    const save = vi.fn(async () => {})
    const saver = createAutosaver(save, 500)
    saver.schedule('2026-11-28', doc('before lock'))
    await saver.flush()
    expect(save).toHaveBeenCalledWith('2026-11-28', doc('before lock'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('flush with nothing pending does not save', async () => {
    const save = vi.fn(async () => {})
    await createAutosaver(save, 500).flush()
    expect(save).not.toHaveBeenCalled()
  })

  it('saves pending under its own date when the date changes', async () => {
    const save = vi.fn(async () => {})
    const saver = createAutosaver(save, 500)
    saver.schedule('2026-11-27', doc('old day'))
    saver.schedule('2026-11-28', doc('new day'))
    expect(save).toHaveBeenCalledWith('2026-11-27', doc('old day'))
    await vi.advanceTimersByTimeAsync(500)
    expect(save).toHaveBeenLastCalledWith('2026-11-28', doc('new day'))
    expect(save).toHaveBeenCalledTimes(2)
  })
})
