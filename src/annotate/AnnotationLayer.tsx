import { memo, useEffect, useRef, useState } from 'react'
import type { Size } from '../viewer/zoom'
import { markBounds, movedBy, strokePath, touchesMark, touchesRect, type Mark, type Pen, type PenMark, type TextMark } from './model'
// Loads the bundled text box font.
import './textFont'
import type { MarkEdits } from './useAnnotations'
import { plainBaseSize, textBoxSize } from './textSize'

interface Props {
  /** Page index the marks belong to (0 for a PNG/JPG). */
  page: number
  /** Page size in page units (PDF points, or image pixels). */
  size: Size
  /** Screen px per page unit at the current zoom. */
  scale: number
  marks: Mark[] | undefined
  /** Tool to draw with, or null when not drawing (marks are shown, the page underneath stays usable). */
  pen: Pen | null
  edits: MarkEdits
  /** The mark picked with the Edit marks tool, if it's on this page. */
  selectedId: string | null
  /** The page is turned on screen this far clockwise (an image); drags are turned back into page directions. */
  rotation?: number
  /** The body text size near a page point, in page units (PDF pages with text); text boxes match it. */
  textSizeAt?: (y: number) => number | undefined
}

type Live = Omit<PenMark, 'id'>

/** A text box being typed in: a new one (not in the marks yet) or a copy of an existing one. */
interface Draft extends TextMark {
  isNew: boolean
  /** The page-unit size the toolbar's middle size stands for here; a size picked while typing steps from it. */
  base: number
}

/**
 * The marks on one page, stretched over the page in page units so they stay sharp and lined up at every zoom.
 * Highlights go in the lowest SVG, blended with "multiply" so the text under them stays dark, and opaque inside it so
 * overlapping highlights don't add up to darker patches. Pen strokes go in the SVG above, which also takes the mouse
 * while drawing or placing text. Text boxes are HTML on top of both.
 */
export const AnnotationLayer = memo(function AnnotationLayer({ page, size, scale, marks, pen, edits, selectedId, rotation = 0, textSizeAt }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [live, setLive] = useState<Live | null>(null)
  const liveRef = useRef(live)
  liveRef.current = live
  const [draft, setDraft] = useState<Draft | null>(null)
  const draftRef = useRef(draft)
  draftRef.current = draft
  /**
   * While erasing: where the eraser was last checked, whether it has started dragging, the marks already removed, and
   * the undo group that makes the whole drag one step.
   */
  const erasing = useRef<{ x: number; y: number; moved: boolean; erased: Set<string>; group: string } | null>(null)
  const textEls = useRef(new Map<string, HTMLElement>())
  /** While dragging a selected mark: the mark as it was, where the drag began, and the undo group of this drag. */
  const moving = useRef<{ mark: Mark; x: number; y: number; moved: boolean; group: string } | null>(null)

  // A colour or size picked in the toolbar while typing applies to that text box.
  const textStyle = pen?.kind === 'text' ? `${pen.color} ${pen.size}` : null
  const lastTextStyle = useRef(textStyle)
  useEffect(() => {
    if (!textStyle || textStyle === lastTextStyle.current) return
    lastTextStyle.current = textStyle
    setDraft((d) => d && { ...d, color: pen!.color, size: textBoxSize(d.base, pen!.size) })
    // Only a toolbar change should restyle the box, not a zoom change.
  }, [textStyle])

  /**
   * Page units per screen px, and the page point under the mouse. Through the layer's own on-screen transform, so it is
   * right whatever the zoom and however the page is turned.
   */
  function toPage(e: { clientX: number; clientY: number }) {
    const ctm = svgRef.current!.getScreenCTM()
    if (!ctm) {
      const rect = svgRef.current!.getBoundingClientRect()
      const unit = size.width / rect.width
      return { unit, x: (e.clientX - rect.left) * unit, y: (e.clientY - rect.top) * (size.height / rect.height) }
    }
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    return { unit: 1 / Math.hypot(ctm.a, ctm.b), x: p.x, y: p.y }
  }

  function onPointerDown(e: React.PointerEvent) {
    if (!pen || e.button !== 0) return
    // Keep the click from panning the image or starting a text selection.
    e.preventDefault()
    e.stopPropagation()
    const { unit, x, y } = toPage(e)
    // A click next to an open text box closes it first.
    const typing = draftRef.current
    if (typing) (document.activeElement as HTMLElement | null)?.blur()
    if (pen.kind === 'text') {
      // With the text tool that click only closes it; the next click places a new one.
      if (typing) return
      // Sized in page units, not screen px, so the box is the same size on the page at every zoom.
      const base = baseAt(y)
      const fontSize = textBoxSize(base, pen.size)
      // Put the click at the middle of the first line.
      setDraft({ id: crypto.randomUUID(), kind: 'text', isNew: true, base, x, y: y - fontSize * 0.6, text: '', color: pen.color, size: fontSize })
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    if (pen.kind === 'select') {
      const mark = markAt(x, y, pen.size * unit)
      edits.select(page, mark?.id ?? null)
      moving.current = mark ? { mark, x, y, moved: false, group: crypto.randomUUID() } : null
      return
    }
    if (pen.kind === 'eraser') {
      erasing.current = { x, y, moved: false, erased: new Set(), group: crypto.randomUUID() }
      eraseAt(x, y, pen.size * unit, false)
      return
    }
    setLive({ kind: pen.kind === 'pen' ? 'pen' : 'marker', color: pen.color, width: pen.size * unit, points: [x, y] })
  }

  /**
   * Removes the marks the eraser circle touches. A click (`all` false) removes only the topmost one: text boxes first,
   * then pen strokes, then highlights. Dragging removes everything it passes over.
   */
  function eraseAt(x: number, y: number, r: number, all: boolean) {
    const { erased, group } = erasing.current!
    for (let m = markAt(x, y, r, erased); m; m = all ? markAt(x, y, r, erased) : undefined) {
      erased.add(m.id)
      edits.remove(page, m.id, group)
    }
  }

  /** The topmost mark touching the circle: text boxes first, then pen strokes, then highlights. */
  function markAt(x: number, y: number, r: number, skip?: Set<string>): Mark | undefined {
    const left = (marks ?? []).filter((m) => !skip?.has(m.id))
    const layers = [left.filter((m) => m.kind === 'text'), left.filter((m) => m.kind === 'pen'), left.filter((m) => m.kind === 'marker' || m.kind === 'text-highlight')]
    // Later marks are drawn on top of earlier ones.
    for (const layer of layers) {
      const hit = [...layer].reverse().find((m) => (m.kind === 'text' ? touchesText(m.id, x, y, r) : touchesMark(m, x, y, r)))
      if (hit) return hit
    }
  }

  /** Text boxes are sized by the browser, so their box is measured on screen and turned into page units. */
  function touchesText(id: string, x: number, y: number, r: number) {
    const el = textEls.current.get(id)
    if (!el) return false
    // Its corners on screen taken back to the page (a turned page turns the box by quarters, so it stays a box).
    const box = el.getBoundingClientRect()
    const corners = [toPage({ clientX: box.left, clientY: box.top }), toPage({ clientX: box.right, clientY: box.bottom })]
    const left = Math.min(corners[0].x, corners[1].x)
    const top = Math.min(corners[0].y, corners[1].y)
    return touchesRect({ x: left, y: top, width: Math.abs(corners[1].x - corners[0].x), height: Math.abs(corners[1].y - corners[0].y) }, x, y, r)
  }

  function onPointerMove(e: React.PointerEvent) {
    const move = moving.current
    if (move) {
      e.stopPropagation()
      const { unit, x, y } = toPage(e)
      // A few pixels of wobble while clicking isn't a move.
      if (!move.moved && Math.hypot(x - move.x, y - move.y) < 3 * unit) return
      move.moved = true
      edits.update(page, move.mark.id, movedBy(move.mark, x - move.x, y - move.y), move.group)
      return
    }
    const erase = erasing.current
    if (erase && pen?.kind === 'eraser') {
      e.stopPropagation()
      const coalesced = e.nativeEvent.getCoalescedEvents?.() ?? []
      for (const ev of coalesced.length ? coalesced : [e.nativeEvent]) {
        const { unit, x, y } = toPage(ev)
        const r = pen.size * unit
        // A few pixels of wobble while clicking isn't a drag, so it can't reach the mark under the one clicked.
        if (!erase.moved && Math.hypot(x - erase.x, y - erase.y) < 3 * unit) continue
        erase.moved = true
        // Check every radius along the way, so a quick swipe doesn't jump over a thin stroke.
        const steps = Math.ceil(Math.hypot(x - erase.x, y - erase.y) / r)
        for (let k = 1; k <= steps; k++) eraseAt(erase.x + ((x - erase.x) * k) / steps, erase.y + ((y - erase.y) * k) / steps, r, true)
        erase.x = x
        erase.y = y
      }
      return
    }
    const current = liveRef.current
    if (!current) return
    e.stopPropagation()
    const points = [...current.points]
    const coalesced = e.nativeEvent.getCoalescedEvents?.() ?? []
    for (const ev of coalesced.length ? coalesced : [e.nativeEvent]) {
      const { unit, x, y } = toPage(ev)
      // Skip points less than half a screen pixel from the last one.
      if (Math.hypot(x - points[points.length - 2], y - points[points.length - 1]) >= unit / 2) points.push(x, y)
    }
    if (points.length !== current.points.length) setLive({ ...current, points })
  }

  function onPointerUp() {
    erasing.current = null
    moving.current = null
    const current = liveRef.current
    if (!current) return
    setLive(null)
    edits.add(page, { id: crypto.randomUUID(), ...current })
  }

  /** The size the toolbar's middle size stands for at this height of the page, in page units. */
  function baseAt(y: number) {
    return textSizeAt?.(y) ?? plainBaseSize(size.width)
  }

  /** Saves the text box being typed in. An emptied box is removed. */
  function finishTyping() {
    const d = draftRef.current
    if (!d) return
    // Cleared now, so a blur arriving before the next render can't save it twice.
    draftRef.current = null
    setDraft(null)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { isNew, base, ...mark } = d
    const text = mark.text.replace(/\s+$/, '')
    if (isNew) {
      if (text.trim()) edits.add(page, { ...mark, text })
    } else if (!text.trim()) {
      edits.remove(page, mark.id)
    } else {
      edits.update(page, mark.id, { text, color: mark.color, size: mark.size })
    }
  }

  if (!pen && !marks?.length && !draft) return null

  const all: (Mark | Live)[] = live ? [...(marks ?? []), live] : (marks ?? [])
  const highlights = all.filter((m) => m.kind === 'marker' || m.kind === 'text-highlight')
  const strokes = all.filter((m) => m.kind === 'pen')
  const texts = all.filter((m): m is TextMark => m.kind === 'text' && m.id !== draft?.id)
  const viewBox = `0 0 ${size.width} ${size.height}`
  const draw = (m: Mark | Live, i: number) =>
    m.kind === 'text-highlight' ? (
      <g key={'id' in m ? m.id : 'live'} fill={m.color}>
        {m.rects.map((r, j) => (
          <rect key={j} x={r.x} y={r.y} width={r.width} height={r.height} rx={r.height * 0.12} />
        ))}
      </g>
    ) : m.kind === 'text' ? null : (
      <path key={'id' in m ? m.id : `live${i}`} d={strokePath(m.points)} stroke={m.color} strokeWidth={m.width} />
    )
  const textMode = pen?.kind === 'text'
  const selected = marks?.find((m) => m.id === selectedId)
  const outline = selected && selected.kind !== 'text' ? markBounds(selected) : null

  return (
    <>
      {highlights.length > 0 && (
        <svg className="annot-highlights" viewBox={viewBox} preserveAspectRatio="none" aria-hidden="true">
          {highlights.map(draw)}
        </svg>
      )}
      <svg
        ref={svgRef}
        className={`annot-layer${pen ? ' drawing' : ''}${textMode ? ' placing-text' : ''}${pen?.kind === 'select' ? ' selecting' : ''}`}
        style={pen?.kind === 'eraser' ? { cursor: eraserCursor(pen.size) } : undefined}
        viewBox={viewBox}
        preserveAspectRatio="none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => {
          if (!pen) return
          e.stopPropagation()
          if (selected?.kind !== 'text') return
          edits.select(page, null)
          setDraft({ ...selected, isNew: false, base: baseAt(selected.y) })
        }}
      >
        {strokes.map(draw)}
        {outline && <rect className="mark-outline" x={outline.x} y={outline.y} width={outline.width} height={outline.height} />}
      </svg>
      {(texts.length > 0 || draft) && (
        <div className={`annot-texts${textMode ? ' editable' : ''}`}>
          {texts.map((m) => (
            <TextBox
              key={m.id}
              mark={m}
              scale={scale}
              rotation={rotation}
              selected={m.id === selectedId}
              boxRef={(el) => {
                if (el) textEls.current.set(m.id, el)
                else textEls.current.delete(m.id)
              }}
              onMove={(x, y) => edits.update(page, m.id, { x, y })}
              onEdit={() => {
                finishTyping()
                setDraft({ ...m, isNew: false, base: baseAt(m.y) })
              }}
            />
          ))}
          {draft && <TextEditor draft={draft} scale={scale} onChange={(text) => setDraft({ ...draft, text })} onDone={finishTyping} />}
        </div>
      )}
    </>
  )
})

/** A move on screen as a move on a page turned `rotation` degrees clockwise (quarter turns). */
function unturn(dx: number, dy: number, rotation: number): [number, number] {
  if (rotation === 90) return [dy, -dx]
  if (rotation === 180) return [-dx, -dy]
  if (rotation === 270) return [-dy, dx]
  return [dx, dy]
}

/** A ring the size of the eraser, white with a dark line so it shows on light and dark pages. */
function eraserCursor(radius: number): string {
  const c = radius + 2
  const ring = (stroke: string, width: number) => `<circle cx='${c}' cy='${c}' r='${radius}' fill='none' stroke='${stroke}' stroke-width='${width}'/>`
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${2 * c}' height='${2 * c}'>${ring('white', 3)}${ring('black', 1.2)}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${c} ${c}, crosshair`
}

const boxStyle = (m: TextMark, scale: number): React.CSSProperties => ({
  left: m.x * scale,
  top: m.y * scale,
  fontSize: m.size * scale,
  color: m.color
})

/** A placed text box. With the text tool picked: drag to move it, double-click to edit it. */
function TextBox({
  mark,
  scale,
  rotation,
  selected,
  boxRef,
  onMove,
  onEdit
}: {
  mark: TextMark
  scale: number
  /** The page is turned this far clockwise on screen: a drag on screen is turned back into a move on the page. */
  rotation: number
  selected: boolean
  boxRef: (el: HTMLDivElement | null) => void
  onMove: (x: number, y: number) => void
  onEdit: () => void
}) {
  const drag = useRef<{ x: number; y: number } | null>(null)
  const [offset, setOffset] = useState<{ dx: number; dy: number } | null>(null)

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY }
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current) return
    e.stopPropagation()
    // The drag on screen, turned back into the page's own directions (the box is drawn inside the turned page).
    const [dx, dy] = unturn(e.clientX - drag.current.x, e.clientY - drag.current.y, rotation)
    // A few pixels of wobble while clicking isn't a move.
    if (offset || Math.hypot(dx, dy) > 3) setOffset({ dx, dy })
  }
  function onPointerUp() {
    if (!drag.current) return
    drag.current = null
    if (offset) onMove(mark.x + offset.dx / scale, mark.y + offset.dy / scale)
    setOffset(null)
  }

  const style = boxStyle(mark, scale)
  if (offset) style.transform = `translate(${offset.dx}px, ${offset.dy}px)`
  return (
    <div
      ref={boxRef}
      className={`text-box${offset || selected ? ' moving' : ''}`}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={(e) => {
        e.stopPropagation()
        onEdit()
      }}
      title="Drag to move, double-click to edit"
    >
      {mark.text}
    </div>
  )
}

/**
 * Typing in a text box. Keys stay inside it, so letters, Space, Esc and + − 0 1 don't reach the viewer's shortcuts.
 * Esc or a click elsewhere finishes it.
 */
function TextEditor({ draft, scale, onChange, onDone }: { draft: Draft; scale: number; onChange: (text: string) => void; onDone: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.focus({ preventScroll: true })
    el.setSelectionRange(el.value.length, el.value.length)
  }, [])
  return (
    <textarea
      ref={ref}
      className="text-box editing"
      style={boxStyle(draft, scale)}
      value={draft.text}
      rows={1}
      spellCheck={false}
      aria-label="Text box"
      onChange={(e) => onChange(e.target.value)}
      onBlur={onDone}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Escape') e.currentTarget.blur()
      }}
      onKeyUp={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    />
  )
}
