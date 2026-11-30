import { useEffect, useRef } from 'react'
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

/** How long one wheel turn waits before the next can switch tabs, so a touchpad doesn't race through them. */
const WHEEL_MS = 160

/**
 * Open files as tabs along the very top, as in a browser. A click shows a tab, the × or a middle click closes it, and
 * the mouse wheel over the strip turns to the next or previous tab.
 */
export function TabStrip({ tabs, shown, onShow, onClose, onStep, onNew }: { tabs: TabInfo[]; shown: string | null; onShow: (id: string) => void; onClose: (id: string) => void; onStep: (by: 1 | -1) => void; /** + after the tabs: Home, to pick another file for a new tab. */ onNew: () => void }) {
  const strip = useRef<HTMLDivElement>(null)
  const lastWheel = useRef(0)

  // The tab on screen is scrolled into view when there are more tabs than fit.
  useEffect(() => {
    strip.current?.querySelector('.file-tab.shown')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [shown, tabs.length])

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
            className={`file-tab${tab.id === shown ? ' shown' : ''}`}
            role="tab"
            aria-selected={tab.id === shown}
            tabIndex={0}
            title={`${label}\n${tip('nextTab', 'Next tab')} · Middle click or Ctrl+W closes it`}
            onClick={() => onShow(tab.id)}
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
