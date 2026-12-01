import { spawn } from 'node:child_process'

export function createActiveChangedParser(onLock: () => void): (line: string) => void {
  let expectingValue = false
  return (line) => {
    if (line.includes('member=ActiveChanged')) {
      expectingValue = true
      return
    }
    if (expectingValue && line.trim() === 'boolean true') onLock()
    expectingValue = false
  }
}

let watching = false

export function linuxScreenLockWatched(): boolean {
  return watching
}

// Electron's powerMonitor has no lock-screen event on Linux; desktops announce it over D-Bus.
export function watchLinuxScreenLock(onLock: () => void): () => void {
  const monitor = spawn('dbus-monitor', [
    '--session',
    "type='signal',interface='org.freedesktop.ScreenSaver',member='ActiveChanged'",
    "type='signal',interface='org.gnome.ScreenSaver',member='ActiveChanged'",
    "type='signal',interface='org.cinnamon.ScreenSaver',member='ActiveChanged'",
    "type='signal',interface='org.mate.ScreenSaver',member='ActiveChanged'",
    "type='signal',interface='org.xfce.ScreenSaver',member='ActiveChanged'",
  ])
  watching = true
  const feed = createActiveChangedParser(onLock)
  let buffer = ''
  monitor.stdout.setEncoding('utf8')
  monitor.stdout.on('data', (chunk: string) => {
    buffer += chunk
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) feed(line)
  })
  monitor.on('error', () => {
    watching = false
  })
  monitor.on('exit', () => {
    watching = false
  })
  return () => monitor.kill()
}
