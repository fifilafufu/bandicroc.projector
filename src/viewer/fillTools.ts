// The marks made while filling in a Word worksheet, as they are on screen until they're saved into the file:
// highlights and text colours on selected text, and drawing boxes at the end of a paragraph.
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

const inDrawing = (node: Node): boolean => !!node.parentElement?.closest('[data-bp-draw]')

function textNodes(el: HTMLElement): Text[] {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const out: Text[] = []
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (!inDrawing(n)) out.push(n as Text)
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
    else if (!(node instanceof HTMLElement && node.dataset.bpDraw !== undefined)) for (const child of node.childNodes) walk(child)
  }
  walk(el)
  return out
}

interface Stroke {
  color: string
  points: [number, number][]
}

interface Drawing {
  width: number
  height: number
  strokes: Stroke[]
  redraw: () => void
}

const drawings = new WeakMap<HTMLElement, Drawing>()
const PEN_WIDTH = 2.2
const BOX_HEIGHT = 200
const TALLER = 100

function paint(canvas: HTMLCanvasElement, drawing: Drawing, scale: number): void {
  canvas.width = drawing.width * scale
  canvas.height = drawing.height * scale
  const ctx = canvas.getContext('2d')!
  ctx.scale(scale, scale)
  ctx.lineWidth = PEN_WIDTH
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const stroke of drawing.strokes) {
    ctx.strokeStyle = stroke.color
    ctx.beginPath()
    stroke.points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
    // A single dot is a stroke too.
    if (stroke.points.length === 1) ctx.lineTo(stroke.points[0][0] + 0.01, stroke.points[0][1])
    ctx.stroke()
  }
}

/**
 * Puts a box to draw in at the end of a paragraph: a pen in four colours, undo, clear, taller, and remove. When saved it
 * becomes a picture in that paragraph. `onChange` is told about every change.
 */
export function addDrawingBox(paragraph: HTMLElement, onChange: () => void): void {
  const host = document.createElement('span')
  host.dataset.bpDraw = ''
  host.className = 'bp-draw'
  host.contentEditable = 'false'
  const canvas = document.createElement('canvas')
  const drawing: Drawing = { width: Math.min(560, Math.max(200, Math.floor(paragraph.clientWidth) - 4)), height: BOX_HEIGHT, strokes: [], redraw: () => {} }
  let color = INKS[0].css
  drawing.redraw = () => {
    canvas.style.width = `${drawing.width}px`
    canvas.style.height = `${drawing.height}px`
    paint(canvas, drawing, 2)
  }

  const bar = document.createElement('span')
  bar.className = 'bp-draw-bar'
  const button = (label: string, title: string, onClick: () => void): HTMLButtonElement => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = label
    b.title = title
    b.addEventListener('click', onClick)
    bar.appendChild(b)
    return b
  }
  const dots = INKS.map((ink) => {
    const b = button('', `${ink.name} pen`, () => {
      color = ink.css
      dots.forEach((d) => d.classList.toggle('picked', d === b))
    })
    b.className = 'bp-draw-dot'
    b.style.background = ink.css
    b.setAttribute('aria-label', `${ink.name} pen`)
    return b
  })
  dots[0].classList.add('picked')
  const changed = () => {
    drawing.redraw()
    onChange()
  }
  button('Undo', 'Take back the last line', () => (drawing.strokes.pop(), changed()))
  button('Clear', 'Wipe the drawing', () => ((drawing.strokes.length = 0), changed()))
  button('Taller', 'Make the box taller', () => ((drawing.height += TALLER), changed()))
  button('Remove', 'Take the drawing box away', () => (host.remove(), onChange()))

  // Where the pointer is on the drawing, whatever the zoom.
  const at = (e: PointerEvent): [number, number] => {
    const box = canvas.getBoundingClientRect()
    return [((e.clientX - box.left) * drawing.width) / box.width, ((e.clientY - box.top) * drawing.height) / box.height]
  }
  let stroke: Stroke | null = null
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    stroke = { color, points: [at(e)] }
    drawing.strokes.push(stroke)
    drawing.redraw()
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!stroke) return
    stroke.points.push(at(e))
    drawing.redraw()
  })
  const end = () => {
    if (!stroke) return
    stroke = null
    onChange()
  }
  canvas.addEventListener('pointerup', end)
  canvas.addEventListener('pointercancel', end)

  host.append(bar, canvas)
  paragraph.appendChild(host)
  drawings.set(host, drawing)
  drawing.redraw()
  onChange()
}

/** The drawings in a paragraph that have something drawn, as PNG files with their size on the page. */
export async function drawingsOf(el: HTMLElement): Promise<{ png: Uint8Array; width: number; height: number }[]> {
  const out: { png: Uint8Array; width: number; height: number }[] = []
  for (const host of el.querySelectorAll<HTMLElement>('[data-bp-draw]')) {
    const drawing = drawings.get(host)
    if (!drawing || drawing.strokes.length === 0) continue
    const canvas = document.createElement('canvas')
    paint(canvas, drawing, 2)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (blob) out.push({ png: new Uint8Array(await blob.arrayBuffer()), width: drawing.width, height: drawing.height })
  }
  return out
}

/** True when a paragraph has a mark that isn't saved yet: a look or a drawing with something in it. */
export const hasMarks = (el: HTMLElement): boolean =>
  !!el.querySelector('.bp-look') || [...el.querySelectorAll<HTMLElement>('[data-bp-draw]')].some((host) => (drawings.get(host)?.strokes.length ?? 0) > 0)
