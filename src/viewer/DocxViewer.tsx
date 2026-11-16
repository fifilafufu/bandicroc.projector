import { useCallback, useEffect, useRef, useState } from 'react'
import type { ShortcutId } from '../../shared/shortcuts'
import type { FileEntry } from '../../shared/types'
import { pressed, tip } from '../app/shortcuts'
import { MinusIcon, PlusIcon } from '../components/icons'
import { useIdle } from './useIdle'
import { ZOOM_STEP } from './zoom'

const IDLE_MS = 2000
const MIN_ZOOM = 0.5
const MAX_ZOOM = 3

const clamp = (zoom: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))

/** Word (.docx) viewer: the file's pages laid out close to Word, read-only. Ctrl+wheel or +/− to zoom (50–300%). */
export function DocxViewer({ file }: { file: FileEntry }) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const pagesRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [zoom, setZoom] = useState(1)
  const [idle, wake] = useIdle(IDLE_MS)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const [bytes, { renderAsync }] = await Promise.all([window.api.readFile(file.path), import('docx-preview')])
        // Laid out off screen first, so a file opened and left at once never lands on the page.
        const box = document.createElement('div')
        await renderAsync(bytes, box, box, {
          className: 'docx',
          inWrapper: true,
          breakPages: true,
          // Fonts and web pages packed into the file are left out: nothing in it is loaded or run.
          ignoreFonts: true,
          renderAltChunks: false,
          renderComments: false,
          renderChanges: false
        })
        if (cancelled) return
        pagesRef.current?.replaceChildren(...box.childNodes)
        setState('ready')
      } catch {
        if (!cancelled) setState('failed')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [file.path])

  const zoomBy = useCallback((factor: number) => setZoom((z) => clamp(z * factor)), [])

  // Ctrl+wheel zooms; the wheel alone scrolls. Needs a non-passive listener.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      zoomBy(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 16 : 1) * 0.0015))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomBy, state])

  // Keys from Settings: zoom in and out, actual size.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const keys: [ShortcutId, () => void][] = [
        ['zoomIn', () => zoomBy(ZOOM_STEP)],
        ['zoomOut', () => zoomBy(1 / ZOOM_STEP)],
        ['actualSize', () => setZoom(1)]
      ]
      const action = keys.find(([id]) => pressed(e, id))?.[1]
      if (action && !document.querySelector('.dialog-backdrop')) {
        e.preventDefault()
        action()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [zoomBy])

  if (state === 'failed') {
    return (
      <div className="stage stage-message">
        <p>This Word file could not be opened. It may have been moved, deleted or damaged.</p>
      </div>
    )
  }

  const percent = Math.round(zoom * 100)
  return (
    <div className="stage stage-docx" onPointerMove={wake}>
      <div ref={scrollRef} className="docx-scroll">
        {/* Links in the file are shown, not followed. */}
        <div ref={pagesRef} className="docx-pages" style={{ zoom }} onClickCapture={(e) => (e.target as Element).closest('a') && e.preventDefault()} />
      </div>
      {state === 'loading' && <span className="spinner stage-spinner" role="status" aria-label="Opening" />}
      {state === 'ready' && (
        <div className={`viewer-toolbar overlay${idle ? ' idle' : ''}`} onPointerEnter={wake}>
          <button className="overlay-btn" onClick={() => zoomBy(1 / ZOOM_STEP)} disabled={zoom <= MIN_ZOOM + 0.001} title={tip('zoomOut', 'Zoom out')} aria-label="Zoom out">
            <MinusIcon />
          </button>
          <span className="zoom-percent" aria-live="polite">
            {percent}%
          </span>
          <button className="overlay-btn" onClick={() => zoomBy(ZOOM_STEP)} disabled={zoom >= MAX_ZOOM - 0.001} title={tip('zoomIn', 'Zoom in')} aria-label="Zoom in">
            <PlusIcon />
          </button>
          <span className="overlay-sep" />
          <button className="overlay-btn overlay-text-btn" onClick={() => setZoom(1)} disabled={percent === 100} title={tip('actualSize', 'Actual size')}>
            100%
          </button>
        </div>
      )}
    </div>
  )
}
