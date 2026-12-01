export function createIdleTimer(
  minutes: number,
  onIdle: () => void,
): { poke(): void; stop(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined
  const poke = (): void => {
    clearTimeout(timer)
    timer = setTimeout(onIdle, minutes * 60_000)
  }
  poke()
  return { poke, stop: () => clearTimeout(timer) }
}
