import { describe, expect, it, vi } from 'vitest'
import { createActiveChangedParser } from './screenLock'

const SIGNAL =
  'signal time=1700000000.1 sender=:1.23 -> destination=(null destination) serial=9 path=/org/freedesktop/ScreenSaver; interface=org.freedesktop.ScreenSaver; member=ActiveChanged'

describe('createActiveChangedParser', () => {
  it('fires when the screensaver becomes active', () => {
    const onLock = vi.fn()
    const feed = createActiveChangedParser(onLock)
    feed(SIGNAL)
    feed('   boolean true')
    expect(onLock).toHaveBeenCalledTimes(1)
  })

  it('ignores deactivation and unrelated lines', () => {
    const onLock = vi.fn()
    const feed = createActiveChangedParser(onLock)
    feed(SIGNAL)
    feed('   boolean false')
    feed('   boolean true')
    feed('method call time=1 sender=:1.1 member=Hello')
    expect(onLock).not.toHaveBeenCalled()
  })
})
