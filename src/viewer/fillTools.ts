// The marks made while filling in a Word worksheet, as they are on screen until they're saved into the file:
// highlights and text colours on selected text.
import type { TextLook } from '../../shared/docx'

/** Word's own highlight colours, and "none" to take a highlight off. */
export const HIGHLIGHTS = [
  { value: 'yellow', name: 'Yellow', css: '#ffff00' },
  { value: 'green', name: 'Green', css: '#00ff00' },
  { value: 'cyan', name: 'Turquoise', css: '#00ffff' },
  { value: 'magenta', name: 'Pink', css: '#ff00ff' },
  { value: 'none', name: 'No highlight', css: '#ffffff' }
]

/** Text colours (RRGGBB as Word writes them), and "auto" for the usual colour. */
export const INKS = [
  { value: 'auto', name: 'Black', css: '#000000' },
  { value: 'C62828', name: 'Red', css: '#c62828' },
  { value: '1565C0', name: 'Blue', css: '#1565c0' },
  { value: '2E7D32', name: 'Green', css: '#2e7d32' }
]

function textNodes(el: HTMLElement): Text[] {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const out: Text[] = []
  for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n as Text)
  return out
}

/**
 * Gives the selected text inside the typable paragraphs a highlight or a text colour: each stretch of it is wrapped in
 * a span of its own, read back by `looksOf` when saving. False when no text of theirs is selected.
 */
export function applyLook(paragraphs: HTMLElement[], look: { hl?: string; ink?: string }): boolean {
  const selection = window.getSelection()
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return false
  const range = selection.getRangeAt(0)
  // Found first, changed after: wrapping moves the nodes the selection is made of.
  const parts: { node: Text; start: number; end: number }[] = []
  for (const el of paragraphs) {
    if (!range.intersectsNode(el)) continue
    for (const node of textNodes(el)) {
      if (!range.intersectsNode(node)) continue
      const start = node === range.startContainer ? range.startOffset : 0
      const end = node === range.endContainer ? range.endOffset : node.length
      if (end > start) parts.push({ node, start, end })
    }
  }
  if (parts.length === 0) return false
  for (const { node, start, end } of parts) {
    if (end < node.length) node.splitText(end)
    const target = start > 0 ? node.splitText(start) : node
    const parent = target.parentElement!
    let wrapper = parent
    if (!parent.classList.contains('bp-look') || parent.childNodes.length !== 1) {
      wrapper = document.createElement('span')
      wrapper.className = 'bp-look'
      parent.insertBefore(wrapper, target)
      wrapper.appendChild(target)
    }
    if (look.hl) {
      wrapper.dataset.hl = look.hl
      wrapper.style.backgroundColor = HIGHLIGHTS.find((h) => h.value === look.hl)!.css
    }
    if (look.ink) {
      wrapper.dataset.ink = look.ink
      wrapper.style.color = INKS.find((i) => i.value === look.ink)!.css
    }
  }
  selection.removeAllRanges()
  return true
}

/** The highlights and text colours given to a paragraph since it was loaded, on the letters of its text now. */
export function looksOf(el: HTMLElement, length: number): { from: number; to: number; look: TextLook }[] {
  const out: { from: number; to: number; look: TextLook }[] = []
  let at = 0
  const walk = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node as Text
      const [from, to] = [at, Math.min(length, at + text.length)]
      at += text.length
      if (to <= from) return
      const hl = text.parentElement?.closest<HTMLElement>('.bp-look[data-hl]')?.dataset.hl
      const ink = text.parentElement?.closest<HTMLElement>('.bp-look[data-ink]')?.dataset.ink
      if (hl) out.push({ from, to, look: { highlight: hl === 'none' ? null : hl } })
      if (ink) out.push({ from, to, look: { color: ink === 'auto' ? null : ink } })
      return
    }
    if (node.nodeName === 'BR') at += 1
    else for (const child of node.childNodes) walk(child)
  }
  walk(el)
  return out
}

/** True when a paragraph has a highlight or a text colour that isn't saved yet. */
export const hasMarks = (el: HTMLElement): boolean => !!el.querySelector('.bp-look')
