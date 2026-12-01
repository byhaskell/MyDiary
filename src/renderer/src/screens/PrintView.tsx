import { useEffect, useRef } from 'react'

async function waitForAssets(root: HTMLElement): Promise<void> {
  // Fonts start loading only after layout; without it fonts.ready resolves before Marck Script arrives.
  root.getBoundingClientRect()
  await document.fonts.ready
  await Promise.all([...root.querySelectorAll('img')].map((img) => img.decode().catch(() => {})))
}

export function PrintView(): React.JSX.Element {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    window.diary
      .getPrintJob()
      .then(async (html) => {
        const el = root.current
        if (!el || !html) throw new Error('no print job')
        // Built in main by docToHtml, which escapes every text and attribute value.
        el.innerHTML = html
        await waitForAssets(el)
        window.diary.printDone()
      })
      .catch((e: Error) => window.diary.printDone(e.message || 'print failed'))
  }, [])

  return <div ref={root} />
}
