import type { Editor } from '@tiptap/react'
import { useEditorState } from '@tiptap/react'

const SIZES = [
  { size: 25, label: 'Мала' },
  { size: 50, label: 'Середня' },
  { size: 100, label: 'На всю ширину' },
]

export function ImageSizeBar({ editor }: { editor: Editor }): React.JSX.Element | null {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e.isActive('image')) return null
      const dom = e.view.nodeDOM(e.state.selection.from) as HTMLElement | null
      const host = dom?.closest('.sheet-inner')
      if (!dom || !host) return null
      const img = dom.getBoundingClientRect()
      const box = host.getBoundingClientRect()
      return {
        size: e.getAttributes('image').size as number,
        top: img.top - box.top,
        left: img.left - box.left,
      }
    },
  })
  if (!state) return null

  return (
    <div className="img-bar" style={{ top: state.top - 44, left: state.left }}>
      {SIZES.map(({ size, label }) => (
        <button
          key={size}
          type="button"
          aria-pressed={state.size === size}
          onMouseDown={(e) => {
            e.preventDefault()
            editor.chain().focus().updateAttributes('image', { size }).run()
          }}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
