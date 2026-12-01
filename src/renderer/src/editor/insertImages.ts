import type { Editor } from '@tiptap/core'
import { editorInserts } from '../hooks/pending'
import { compressImage } from './images'

export function insertImageFiles(editor: Editor, files: File[], at?: number): Promise<void> {
  const images = files.filter((f) => f.type.startsWith('image/'))
  return editorInserts.track(
    (async () => {
      const compressed = await Promise.all(images.map((f) => compressImage(f).catch(() => null)))
      const nodes = compressed
        .filter((img) => img !== null)
        .map(({ src, width, height }) => ({
          type: 'image',
          attrs: { src, size: 50, width, height },
        }))
      if (!nodes.length) return
      if (at === undefined) {
        editor.chain().focus().insertContent(nodes).run()
        return
      }
      // The document may have changed while images were compressing.
      const pos = Math.min(at, editor.state.doc.content.size)
      editor.chain().focus().insertContentAt(pos, nodes).run()
    })(),
  )
}
