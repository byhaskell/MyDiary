import type { DocJson, DocNode } from './types'

function hasContent(node: DocNode): boolean {
  if (node.type === 'image') return true
  if (node.text?.trim()) return true
  return node.content?.some(hasContent) ?? false
}

export function isEmptyDoc(doc: DocJson | null): boolean {
  return !doc?.content?.some(hasContent)
}
