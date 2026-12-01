import type { DocJson } from './types'

type Pending = { date: string; doc: DocJson }

export function createAutosaver(
  save: (date: string, doc: DocJson) => Promise<void>,
  delayMs = 500,
): { schedule(date: string, doc: DocJson): void; flush(): Promise<void> } {
  let pending: Pending | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  const flush = async (): Promise<void> => {
    clearTimeout(timer)
    timer = undefined
    if (!pending) return
    const { date, doc } = pending
    pending = null
    await save(date, doc)
  }

  return {
    schedule(date, doc) {
      if (pending && pending.date !== date) void flush()
      pending = { date, doc }
      clearTimeout(timer)
      timer = setTimeout(flush, delayMs)
    },
    flush,
  }
}
