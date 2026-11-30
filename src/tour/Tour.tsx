import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { usePane } from '../app/pane'
import { createPortal } from 'react-dom'
import type { TourId } from '../../shared/tours'
import { TOURS, type TourStep } from './tours'

/** Which tours were seen, and how to mark one seen. Given by App. */
export const TourContext = createContext<{ seen: TourId[]; onSeen: (id: TourId) => void } | null>(null)

/** Time for a screen to settle before its tour starts. */
const SETTLE_MS = 300

/**
 * The tour is drawn over the whole window, but in React it sits inside the screen it explains, so its mouse events
 * would also reach that screen's handlers (the image viewer would grab the mouse to pan and swallow the click on
 * Next). They stop at the tour.
 */
const stop = (e: React.SyntheticEvent) => e.stopPropagation()
const KEEP_EVENTS_IN = {
  onPointerDown: stop,
  onPointerMove: stop,
  onPointerUp: stop,
  onPointerCancel: stop,
  onMouseDown: stop,
  onMouseUp: stop,
  onClick: stop,
  onDoubleClick: stop,
  onContextMenu: stop,
  onWheel: stop,
  onTouchStart: stop
}
/** Room around the highlighted part, and between it and the bubble. */
const PAD = 6
const GAP = 12
const MARGIN = 8

interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** The parts of the screen a step points at (any number of them, shown as one box), or none when they aren't on screen. */
function targetsOf(step: TourStep): HTMLElement[] {
  const shown = [...document.querySelectorAll<HTMLElement>(`[data-tour~="${step.target}"]`)].filter((el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  })
  return step.first ? shown.slice(0, 1) : shown
}

function boxAround(els: HTMLElement[]): Box | null {
  if (els.length === 0) return null
  const rects = els.map((el) => el.getBoundingClientRect())
  const left = Math.max(0, Math.min(...rects.map((r) => r.left)) - PAD)
  const top = Math.max(0, Math.min(...rects.map((r) => r.top)) - PAD)
  const right = Math.min(window.innerWidth, Math.max(...rects.map((r) => r.right)) + PAD)
  const bottom = Math.min(window.innerHeight, Math.max(...rects.map((r) => r.bottom)) + PAD)
  return { left, top, width: right - left, height: bottom - top }
}

/** The bubble below the highlighted part, else above, else beside it, else inside its bottom edge; always in the window. */
function placeBubble(spot: Box, width: number, height: number): { left: number; top: number } {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const clampX = (x: number) => Math.min(Math.max(x, MARGIN), vw - width - MARGIN)
  const clampY = (y: number) => Math.min(Math.max(y, MARGIN), vh - height - MARGIN)
  const centredX = clampX(spot.left + spot.width / 2 - width / 2)
  if (spot.top + spot.height + GAP + height <= vh - MARGIN) return { left: centredX, top: spot.top + spot.height + GAP }
  if (spot.top - GAP - height >= MARGIN) return { left: centredX, top: spot.top - GAP - height }
  const centredY = clampY(spot.top + spot.height / 2 - height / 2)
  if (spot.left + spot.width + GAP + width <= vw - MARGIN) return { left: spot.left + spot.width + GAP, top: centredY }
  if (spot.left - GAP - width >= MARGIN) return { left: spot.left - GAP - width, top: centredY }
  return { left: centredX, top: clampY(spot.top + spot.height - height - GAP) }
}

/** Everything but the spot, so clicks on a try-it step reach the highlighted part. */
function holeAt(spot: Box): string {
  const w = window.innerWidth
  const h = window.innerHeight
  return `path(evenodd, 'M0 0H${w}V${h}H0Z M${spot.left} ${spot.top}h${spot.width}v${spot.height}h${-spot.width}Z')`
}

/**
 * A screen's first-use tour: the screen dims except the part being explained, with a bubble beside it. Starts once the
 * screen has settled and no dialog (or other tour) is open, and only if this tour hasn't been seen.
 */
export function Tour({ id, inDialog = false }: { id: TourId; /** It explains a dialog, so it runs with that one dialog open (not with another on top). */ inDialog?: boolean }) {
  const context = useContext(TourContext)
  // A viewer tab in the background waits until it is on screen.
  const onScreen = usePane().active
  const pending = context !== null && !context.seen.includes(id) && onScreen
  // The steps whose parts were on screen when the tour started; null until it starts.
  const [steps, setSteps] = useState<TourStep[] | null>(null)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (!pending || steps) return
    let settledSince = 0
    const timer = window.setInterval(() => {
      const busy = document.querySelectorAll('.dialog-backdrop').length > (inDialog ? 1 : 0) || document.querySelector('.tour')
      if (busy) return void (settledSince = 0)
      settledSince ||= Date.now()
      if (Date.now() - settledSince < SETTLE_MS) return
      const shown = TOURS[id].filter((step) => !(step.skipAfter && context.seen.includes(step.skipAfter)) && targetsOf(step).length > 0)
      if (shown.length === 0) return
      window.clearInterval(timer)
      setIndex(0)
      setSteps(shown)
    }, 150)
    return () => window.clearInterval(timer)
  }, [pending, steps, id, inDialog])

  const finish = useCallback(() => {
    setSteps(null)
    context?.onSeen(id)
  }, [context, id])

  if (!pending || !steps) return null
  return createPortal(<Spotlight steps={steps} index={index} onIndex={setIndex} onFinish={finish} />, document.body)
}

function Spotlight({ steps, index, onIndex, onFinish }: { steps: TourStep[]; index: number; onIndex: (i: number) => void; onFinish: () => void }) {
  const step = steps[index]
  const last = index === steps.length - 1
  const [spot, setSpot] = useState<Box | null>(null)
  const [bubbleAt, setBubbleAt] = useState<{ left: number; top: number } | null>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)

  const goNext = useCallback(() => (last ? onFinish() : onIndex(index + 1)), [last, onFinish, onIndex, index])
  const goBack = useCallback(() => index > 0 && onIndex(index - 1), [index, onIndex])

  // Keep the faded toolbars visible while a tour runs.
  useEffect(() => {
    document.documentElement.classList.add('tour-open')
    return () => document.documentElement.classList.remove('tour-open')
  }, [])

  // Bring the part into view, then follow it as the window changes size or things move.
  useEffect(() => {
    targetsOf(step)[0]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const measure = () => setSpot((old) => {
      const box = boxAround(targetsOf(step))
      if (!box) return old
      return old && old.left === box.left && old.top === box.top && old.width === box.width && old.height === box.height ? old : box
    })
    measure()
    const timer = window.setInterval(measure, 200)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    next.current?.focus()
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [step])

  useLayoutEffect(() => {
    if (!spot || !bubble.current) return
    const { width, height } = bubble.current.getBoundingClientRect()
    setBubbleAt(placeBubble(spot, width, height))
  }, [spot, step])

  // The tour has the keyboard to itself: Esc skips, → goes on, ← goes back, Enter and Space press the focused bubble
  // button (Enter goes on when the focus is elsewhere); nothing reaches the screen behind.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.stopImmediatePropagation()
      const inBubble = bubble.current?.contains(document.activeElement) ?? false
      // On a try-it step, the highlighted part keeps every key but Esc while it has the focus, so typing works.
      const inSpot = step.tryIt !== undefined && targetsOf(step).some((el) => el.contains(document.activeElement))
      if (inSpot && e.key !== 'Escape') return
      if (e.key === 'Escape') onFinish()
      else if (e.key === 'ArrowRight') goNext()
      else if (e.key === 'ArrowLeft') goBack()
      else if (e.key === 'Enter' && !inBubble) goNext()
      else if (e.key === 'Tab' && !inBubble) next.current?.focus()
      else if (!inBubble || (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Tab')) e.preventDefault()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onFinish, goNext, goBack, step])

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text" {...KEEP_EVENTS_IN}>
      <div className="tour-catcher" style={step.tryIt && spot ? { clipPath: holeAt(spot) } : undefined} onPointerDown={(e) => e.preventDefault()} />
      {spot && <div className="tour-spot" style={spot} />}
      <div className="tour-bubble" ref={bubble} style={bubbleAt ?? { left: -9999, top: 0 }}>
        <p className="tour-count">
          {index + 1} of {steps.length}
        </p>
        <h3 className="tour-title" id="tour-title">
          {step.title}
        </h3>
        <p className="tour-text" id="tour-text">
          {step.text}
        </p>
        {step.tryIt && <p className="tour-try">{step.tryIt}</p>}
        <div className="tour-actions">
          {!last && (
            <button className="btn btn-ghost btn-small" onClick={onFinish}>
              Skip tour
            </button>
          )}
          <span className="tour-spacer" />
          {index > 0 && (
            <button className="btn btn-small" onClick={goBack}>
              Back
            </button>
          )}
          <button className="btn btn-primary btn-small" ref={next} onClick={goNext}>
            {last ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  )
}
