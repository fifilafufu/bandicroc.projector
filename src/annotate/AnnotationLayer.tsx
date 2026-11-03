import { memo, useRef, useState } from 'react'
import type { Size } from '../viewer/zoom'
import { strokePath, type Mark, type Pen, type PenMark } from './model'

interface Props {
  /** Page size in page units (PDF points, or image pixels). */
  size: Size
  marks: Mark[] | undefined
  /** Pen or freehand highlighter to draw with, or null when not drawing (marks are shown, the page underneath stays usable). */
  pen: Pen | null
  onAdd: (mark: Mark) => void
}

type Live = Omit<PenMark, 'id'>

/**
 * The marks on one page as two SVGs whose viewBox is the page size, stretched over the page: they stay sharp and lined
 * up at every zoom. Highlights go in the lower one, blended with "multiply" so the text under them stays dark, and
 * opaque inside it so overlapping highlights don't add up to darker patches. Pen strokes go in the upper one, which
 * also takes the mouse while drawing.
 */
export const AnnotationLayer = memo(function AnnotationLayer({ size, marks, pen, onAdd }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [live, setLive] = useState<Live | null>(null)
  const liveRef = useRef(live)
  liveRef.current = live

  /** Page units per screen px, and the page point under the mouse. */
  function toPage(e: { clientX: number; clientY: number }) {
    const rect = svgRef.current!.getBoundingClientRect()
    const unit = size.width / rect.width
    return { unit, x: (e.clientX - rect.left) * unit, y: (e.clientY - rect.top) * (size.height / rect.height) }
  }

  function onPointerDown(e: React.PointerEvent) {
    if (!pen || e.button !== 0) return
    // Keep the click from panning the image or starting a text selection.
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const { unit, x, y } = toPage(e)
    setLive({ kind: pen.kind === 'pen' ? 'pen' : 'marker', color: pen.color, width: pen.size * unit, points: [x, y] })
  }

  function onPointerMove(e: React.PointerEvent) {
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
    const current = liveRef.current
    if (!current) return
    setLive(null)
    onAdd({ id: crypto.randomUUID(), ...current })
  }

  if (!pen && !marks?.length) return null

  const all: (Mark | Live)[] = live ? [...(marks ?? []), live] : (marks ?? [])
  const highlights = all.filter((m) => m.kind !== 'pen')
  const strokes = all.filter((m) => m.kind === 'pen')
  const viewBox = `0 0 ${size.width} ${size.height}`
  const draw = (m: Mark | Live, i: number) =>
    m.kind === 'text-highlight' ? (
      <g key={'id' in m ? m.id : 'live'} fill={m.color}>
        {m.rects.map((r, j) => (
          <rect key={j} x={r.x} y={r.y} width={r.width} height={r.height} rx={r.height * 0.12} />
        ))}
      </g>
    ) : (
      <path key={'id' in m ? m.id : `live${i}`} d={strokePath(m.points)} stroke={m.color} strokeWidth={m.width} />
    )

  return (
    <>
      {highlights.length > 0 && (
        <svg className="annot-highlights" viewBox={viewBox} preserveAspectRatio="none" aria-hidden="true">
          {highlights.map(draw)}
        </svg>
      )}
      <svg
        ref={svgRef}
        className={`annot-layer${pen ? ' drawing' : ''}`}
        viewBox={viewBox}
        preserveAspectRatio="none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => pen && e.stopPropagation()}
      >
        {strokes.map(draw)}
      </svg>
    </>
  )
})
