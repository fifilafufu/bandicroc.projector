import { useEffect, useRef, useState } from 'react'
import type { FileEntry } from '../../shared/types'
import { dialogOpen } from '../app/keys'
import { tip } from '../app/shortcuts'
import { CloseIcon, FileIcon, ImageIcon, PlusIcon, WordIcon } from './icons'

export interface TabInfo {
  id: string
  name: string
  type: FileEntry['type']
  notes: boolean
}

/** How far the mouse moves before a press on a tab becomes a drag. */
const DRAG_PX = 6
/** How far below the tab row a dragged tab is pulled out into a window of its own. */
const TEAR_PX = 60

/** The ghost's colours: the theme's on screen now. */
function ghostLook(tab: TabInfo | undefined): { title: string; accent: string; text: string; panel: string } {
  const css = getComputedStyle(document.documentElement)
  const token = (name: string) => css.getPropertyValue(name).trim()
  return { title: tab ? `${tab.name}${tab.notes ? ' (notes)' : ''}` : '', accent: token('--accent'), text: token('--text'), panel: token('--surface') }
}

/** How long one wheel turn waits before the next can switch tabs, so a touchpad doesn't race through them. */
const WHEEL_MS = 160

/**
 * Open files as tabs along the very top, as in a browser. A click shows a tab, the × or a middle click closes it, and
 * the mouse wheel over the strip turns to the next or previous tab. A tab dragged along the row moves there; dragged
 * down off the row (or out of the window) it is pulled out into a window of its own.
 */
export function TabStrip({
  tabs,
  shown,
  onShow,
  onClose,
  onStep,
  onNew,
  onMove,
  onPopOut
}: {
  tabs: TabInfo[]
  shown: string | null
  onShow: (id: string) => void
  onClose: (id: string) => void
  onStep: (by: 1 | -1) => void
  /** + after the tabs: Home, to pick another file for a new tab. */
  onNew: () => void
  /** A tab dragged to another place in the row. */
  onMove: (id: string, to: number) => void
  /** A tab dragged off the row: a window of its own, under the mouse (null: wherever the mouse is). */
  onPopOut: (id: string, at: { x: number; y: number } | null) => void
}) {
  const strip = useRef<HTMLDivElement>(null)
  const lastWheel = useRef(0)
  const drag = useRef<{ id: string; x: number; y: number; moved: boolean; out: boolean } | null>(null)
  // The tab being dragged, whether it is off the row, and where the mouse is (for the hint beside it).
  const [dragging, setDragging] = useState<{ id: string; out: boolean; x: number; y: number } | null>(null)
  // A drag ends with a click on the tab, which must not count.
  const justDragged = useRef(false)

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>, id: string) => {
    if (e.button !== 0 || (e.target as Element).closest('.file-tab-close')) return
    drag.current = { id, x: e.clientX, y: e.clientY, moved: false, out: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || !strip.current) return
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_PX) return
    d.moved = true
    const row = strip.current.getBoundingClientRect()
    const wasOut = d.out
    d.out = e.clientY > row.bottom + TEAR_PX || e.clientY < 0 || e.clientX < 0 || e.clientX > window.innerWidth || e.clientY > window.innerHeight
    // Off the row: an outline of the window it will become follows the mouse (also outside this window).
    if (d.out !== wasOut) {
      if (d.out) void window.api.ghostShow(ghostLook(tabs.find((t) => t.id === d.id)))
      else void window.api.ghostHide()
    }
    if (!d.out) {
      // Its place: after every other tab whose middle is left of the mouse.
      const others = [...strip.current.querySelectorAll<HTMLElement>('.file-tab')].filter((el) => el.dataset.id !== d.id)
      const to = others.filter((el) => {
        const r = el.getBoundingClientRect()
        return r.left + r.width / 2 < e.clientX
      }).length
      onMove(d.id, to)
    }
    setDragging({ id: d.id, out: d.out, x: e.clientX, y: e.clientY })
  }
  const endDrag = () => {
    const d = drag.current
    drag.current = null
    setDragging(null)
    if (!d?.moved) return
    justDragged.current = true
    window.setTimeout(() => (justDragged.current = false), 0)
    // The window opens where the ghost was (the main process knows); back on the row, the ghost goes.
    if (d.out) onPopOut(d.id, null)
    else void window.api.ghostHide()
  }

  // The tab on screen is scrolled into view when there are more tabs than fit.
  useEffect(() => {
    strip.current?.querySelector('.file-tab.shown')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [shown, tabs.length])

  // The row going away mid-drag (Shift, a screen change) takes the ghost with it.
  useEffect(
    () => () => {
      if (drag.current?.out) void window.api.ghostHide()
    },
    []
  )

  // A non-passive listener, so the wheel can be kept from scrolling the page.
  useEffect(() => {
    const el = strip.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX
      if (!delta) return
      e.preventDefault()
      const now = Date.now()
      if (now - lastWheel.current < WHEEL_MS || dialogOpen()) return
      lastWheel.current = now
      onStepRef.current(delta > 0 ? 1 : -1)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])
  const onStepRef = useRef(onStep)
  onStepRef.current = onStep

  return (
    <div className="file-tabs" ref={strip} role="tablist" aria-label="Open files" data-tour="file-tabs">
      {tabs.map((tab) => {
        const label = `${tab.name}${tab.notes ? ' (notes)' : ''}`
        return (
          <div
            key={tab.id}
            data-id={tab.id}
            className={`file-tab${tab.id === shown ? ' shown' : ''}${dragging?.id === tab.id ? (dragging.out ? ' dragging tearing' : ' dragging') : ''}`}
            role="tab"
            aria-selected={tab.id === shown}
            tabIndex={0}
            title={`${label}\n${tip('nextTab', 'Next tab')} · Middle click or Ctrl+W closes it · Drag it along the row to move it, or down to open it in a window of its own`}
            onClick={() => !justDragged.current && onShow(tab.id)}
            onPointerDown={(e) => onPointerDown(e, tab.id)}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onLostPointerCapture={() => drag.current && endDrag()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onShow(tab.id)
              }
            }}
            // A middle click closes the tab, as in a browser (on mouse down, so Windows never starts its scroll mode).
            onMouseDown={(e) => {
              if (e.button !== 1) return
              e.preventDefault()
              onClose(tab.id)
            }}
          >
            <span className="file-tab-icon" aria-hidden>
              {tab.type === 'word' ? <WordIcon /> : tab.type === 'image' ? <ImageIcon /> : <FileIcon />}
            </span>
            <span className="file-tab-name">{label}</span>
            <button
              className="file-tab-close"
              aria-label={`Close ${label}`}
              title="Close (Ctrl+W)"
              onClick={(e) => {
                e.stopPropagation()
                onClose(tab.id)
              }}
            >
              <CloseIcon />
            </button>
          </div>
        )
      })}
      <button className="file-tab-new" aria-label="New tab" title="New tab: pick another file (Ctrl+T)" onClick={onNew}>
        <PlusIcon />
      </button>
    </div>
  )
}
