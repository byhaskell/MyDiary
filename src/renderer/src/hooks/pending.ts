export function createPending(): { track<T>(task: Promise<T>): Promise<T>; idle(): Promise<void> } {
  const tasks = new Set<Promise<unknown>>()
  return {
    track(task) {
      const settled = task.catch(() => {}).finally(() => tasks.delete(settled))
      tasks.add(settled)
      return task
    },
    async idle() {
      while (tasks.size) await Promise.all(tasks)
    },
  }
}

// Image compression and Word pastes finish asynchronously; day switches and locks wait for them.
export const editorInserts = createPending()
