import { memo, useRef, useState } from 'react'
import type { Size } from '../viewer/zoom'
import { strokePath, type Mark, type Pen } from './model'

interface Props {
  /** Page size in page units (PDF points, or image pixels). */
  size: Size
  marks: Mark[] | undefined
  /** Pen to draw with, or null when not drawing (marks are shown, the page underneath stays usable). */
  pen: Pen | null
  onAdd: (mark: Mark) => void
}

/**
 * The marks on one page as an SVG whose viewBox is the page size, stretched over the page: it stays sharp and lined up
 * at every zoom. With a pen it also takes the mouse and draws new strokes.
 */
export const AnnotationLayer = memo(function AnnotationLayer({ size, marks, pen, onAdd }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [live, setLive] = useState<{ color: string; width: number; points: number[] } | null>(null)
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
    setLive({ color: pen.color, width: pen.size * unit, points: [x, y] })
  }

  function onPointerMove(e: React.PointerEvent) {
    const current = liveRef.current
    if (!current) return
    e.stopPropagation()
    const points = [...current.points]
    for (const ev of e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]) {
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
    onAdd({ id: crypto.randomUUID(), kind: 'pen', ...current })
  }

  if (!pen && !marks?.length) return null

  return (
    <svg
      ref={svgRef}
      className={`annot-layer${pen ? ' drawing' : ''}`}
      viewBox={`0 0 ${size.width} ${size.height}`}
      preserveAspectRatio="none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={(e) => pen && e.stopPropagation()}
    >
      {marks?.map((m) => <path key={m.id} d={strokePath(m.points)} stroke={m.color} strokeWidth={m.width} />)}
      {live && <path d={strokePath(live.points)} stroke={live.color} strokeWidth={live.width} />}
    </svg>
  )
})
