import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { DoneAtEnd, useScrollResume, type Resume } from './resume'
import type { ShortcutId } from '../../shared/shortcuts'
import type { FileEntry } from '../../shared/types'
import { pressed, tip } from '../app/shortcuts'
import { dialogOpen, isTyping, useWindowKeys } from '../app/keys'
import { NotesEyeButton, TestModeButton, TestToolbar } from '../annotate/TestToolbar'
import { mergeLineRects, type Rect } from '../annotate/model'
import type { Annotations } from '../annotate/useAnnotations'
import { SaveStatus } from '../annotate/SaveStatus'
import { useSaveCopy, type ViewerSession } from '../annotate/useSaveCopy'
import { MinusIcon, PlusIcon, SidebarIcon } from '../components/icons'
import { openPdf } from './pdf'
import { PdfPage } from './PdfPage'
import { PdfThumbnails } from './PdfThumbnails'
import { autoZoom, layoutPages, pageAt, pagesInView } from './pdfLayout'
import { useIdle } from './useIdle'
import { MAX_ZOOM, MIN_ZOOM, ZOOM_STEP, type Size } from './zoom'
import { Tour } from '../tour/Tour'

const IDLE_MS = 2000
const LINE_PX = 16

/** Where the zoom should stay put: a point on a page (as fractions of it), shown at (px, py) in the window. */
interface Anchor {
  index: number
  fx: number
  fy: number
  px: number
  py: number
}

interface Props {
  file: FileEntry
  /** Page thumbnails sidebar shown (remembered in settings). */
  sidebar: boolean
  onSidebarChange: (shown: boolean) => void
  annotations: Annotations
  session: ViewerSession
  /** Reopening at the same place, and Done at the end. */
  resume?: Resume
}

/**
 * PDF viewer: pages in one scrolling column, drawn only near the screen. Wheel scrolls, Ctrl+wheel or +/− zooms
 * (25–400%), text can be selected and copied. Optional sidebar with page thumbnails.
 */
export function PdfViewer({ file, sidebar, onSidebarChange, annotations: a, session, resume = {} }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Page sizes in PDF points. Every page is assumed to match page 1 until its real size has been read.
  const [sizes, setSizes] = useState<Size[]>([])
  const [stage, setStage] = useState<Size>({ width: 0, height: 0 })
  const [zoom, setZoom] = useState<number | null>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [idle, wake] = useIdle(IDLE_MS)
  // While true, the zoom follows the window size (like the image viewer's "fitted").
  const fitted = useRef(true)
  const anchor = useRef<Anchor | null>(null)
  const copy = useSaveCopy(file, a, session)

  // Load the document, show page 1 straight away, then read the other page sizes in the background.
  useEffect(() => {
    let cancelled = false
    let loading: ReturnType<typeof openPdf> | null = null
    const task = (async () => {
      let data: Uint8Array
      try {
        data = await window.api.readFile(file.path)
      } catch {
        throw new Error('missing')
      }
      if (cancelled) return
      loading = openPdf(data)
      const loaded = await loading.promise
      if (cancelled) return
      const first = (await loaded.getPage(1)).getViewport({ scale: 1 })
      if (cancelled) return
      const firstSize = { width: first.width, height: first.height }
      setSizes(Array(loaded.numPages).fill(firstSize))
      setDoc(loaded)
      const all: Size[] = [firstSize]
      for (let i = 2; i <= loaded.numPages; i++) {
        const vp = (await loaded.getPage(i)).getViewport({ scale: 1 })
        if (cancelled) return
        all.push({ width: vp.width, height: vp.height })
      }
      if (all.some((s) => s.width !== firstSize.width || s.height !== firstSize.height)) setSizes(all)
    })()
    task.catch((e: Error) => {
      if (cancelled) return
      if (e?.name === 'PasswordException') setError('This PDF is password-protected, so it can’t be opened here.')
      else if (e?.message === 'missing') setError('This PDF could not be opened. It may have been moved or deleted.')
      else setError('This PDF could not be opened. It may be damaged or not a real PDF.')
    })
    return () => {
      cancelled = true
      loading?.destroy()
    }
  }, [file.path])

  // Track the visible area (without the scrollbars).
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const measure = () => setStage({ width: el.clientWidth, height: el.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [error])

  const layout = useMemo(() => layoutPages(sizes, zoom ?? 1), [sizes, zoom])
  const layoutRef = useRef(layout)
  layoutRef.current = layout
  const columnWidth = Math.max(layout.width, stage.width)
  const pageLeft = (i: number) => Math.floor((columnWidth - layout.boxes[i].width) / 2)

  /** The point on a page that's at (px, py) in the window right now. */
  const anchorAt = useCallback(
    (px: number, py: number): Anchor | null => {
      const el = scrollRef.current
      if (!el || !layout.boxes.length) return null
      const y = el.scrollTop + py
      const index = pageAt(layout.boxes, y)
      const box = layout.boxes[index]
      const left = Math.floor((Math.max(layout.width, el.clientWidth) - box.width) / 2)
      return { index, fx: (el.scrollLeft + px - left) / box.width, fy: (y - box.top) / box.height, px, py }
    },
    [layout]
  )

  // Open at the automatic zoom; follow window resizes while still fitted, keeping the top of the view in place.
  useLayoutEffect(() => {
    if (!sizes.length || !stage.width) return
    if (zoom === null || fitted.current) {
      if (zoom !== null) anchor.current = anchorAt(0, 0)
      setZoom(autoZoom(sizes[0], stage))
    }
    // Only window size and page sizes trigger a refit.
  }, [sizes, stage])

  // After a zoom change, scroll so the anchored point is back where it was.
  useLayoutEffect(() => {
    const el = scrollRef.current
    const a = anchor.current
    if (!el || !a || !layout.boxes[a.index]) return
    anchor.current = null
    const box = layout.boxes[a.index]
    el.scrollLeft = pageLeft(a.index) + a.fx * box.width - a.px
    el.scrollTop = box.top + a.fy * box.height - a.py
    setScrollTop(el.scrollTop)
  }, [layout])

  const zoomTo = useCallback(
    (next: number, px = stage.width / 2, py = stage.height / 2) => {
      if (zoom === null) return
      const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next))
      if (Math.abs(clamped - zoom) < 0.0001) return
      anchor.current = anchorAt(px, py)
      fitted.current = false
      setZoom(clamped)
    },
    [anchorAt, stage, zoom]
  )

  const zoomBy = useCallback((factor: number, px?: number, py?: number) => zoom !== null && zoomTo(zoom * factor, px, py), [zoom, zoomTo])

  const fit = useCallback(() => {
    if (!sizes.length) return
    anchor.current = anchorAt(0, 0)
    fitted.current = true
    setZoom(autoZoom(sizes[0], stage))
  }, [anchorAt, sizes, stage])

  // Ctrl+wheel zooms at the mouse; a plain wheel scrolls as usual. Needs a non-passive listener.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const unit = e.deltaMode === 1 ? LINE_PX : 1
      const rect = el.getBoundingClientRect()
      zoomBy(Math.exp(-e.deltaY * unit * 0.0015), e.clientX - rect.left, e.clientY - rect.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomBy])

  // Keys from Settings: zoom in and out, fit, actual size. Arrows, Page Up/Down, Home/End scroll natively.
  useWindowKeys((e) => {
    if (zoom === null || isTyping(e)) return
    const actions: [ShortcutId, () => void][] = [
      ['zoomIn', () => zoomBy(ZOOM_STEP)],
      ['zoomOut', () => zoomBy(1 / ZOOM_STEP)],
      ['fit', fit],
      ['actualSize', () => zoomTo(1)]
    ]
    const action = actions.find(([id]) => pressed(e, id))?.[1]
    if (action && !dialogOpen()) {
      e.preventDefault()
      action()
    }
  })

  // Arrow keys and Page Up/Down work as soon as the PDF opens.
  useEffect(() => {
    if (doc) scrollRef.current?.focus({ preventScroll: true })
  }, [doc])

  // Hold Space and drag to move the pages around (test mode), instead of drawing or selecting text.
  const dragFrom = useRef<{ x: number; y: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  function onPanStart(e: React.PointerEvent) {
    if (!a.spaceHeld || e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragFrom.current = { x: e.clientX, y: e.clientY }
    setDragging(true)
  }
  function onPanMove(e: React.PointerEvent) {
    const from = dragFrom.current
    if (!from) return
    e.currentTarget.scrollLeft -= e.clientX - from.x
    e.currentTarget.scrollTop -= e.clientY - from.y
    dragFrom.current = { x: e.clientX, y: e.clientY }
  }
  function onPanEnd() {
    dragFrom.current = null
    setDragging(false)
  }

  // Highlighter on text pages: select text as usual; letting go of the mouse turns the selection into a highlight.
  const highlightColor = a.pen?.kind === 'highlighter' ? a.pen.color : null
  const sizesRef = useRef(sizes)
  sizesRef.current = sizes
  useEffect(() => {
    if (!highlightColor) return
    let timer = 0
    const onUp = () => {
      clearTimeout(timer)
      // Wait until the browser has finished the selection.
      timer = window.setTimeout(() => {
        const el = scrollRef.current
        const selection = window.getSelection()
        if (!el || !selection || selection.isCollapsed || !el.contains(selection.anchorNode)) return
        const byPage = selectionRectsByPage(selection, el, sizesRef.current)
        selection.removeAllRanges()
        for (const [index, rects] of byPage) {
          const merged = mergeLineRects(rects)
          if (merged.length) a.edits.add(index,{ id: crypto.randomUUID(), kind: 'text-highlight', color: highlightColor, rects: merged })
        }
      })
    }
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointerup', onUp)
      clearTimeout(timer)
    }
  }, [highlightColor, a.edits])

  const frame = useRef(0)
  function onScroll() {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => setScrollTop(scrollRef.current?.scrollTop ?? 0))
  }
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  // Pages on screen, plus a couple ahead and behind (fewer when zoomed far in, as each page is big).
  const [firstVisible, lastVisible] = pagesInView(layout.boxes, scrollTop, scrollTop + stage.height)
  const ahead = (zoom ?? 1) > 2 ? 1 : 2
  const firstActive = firstVisible - ahead
  const lastActive = lastVisible + ahead
  const atBottom = scrollTop + stage.height >= layout.height - 2
  const currentPage = atBottom ? layout.boxes.length : pageAt(layout.boxes, scrollTop + stage.height / 2) + 1

  // Stable, so the thumbnails don't all re-render on every scroll.
  const goToPage = useCallback((page: number) => {
    const el = scrollRef.current
    const boxes = layoutRef.current.boxes
    const box = boxes[Math.min(boxes.length, Math.max(1, page)) - 1]
    if (el && box) el.scrollTop = box.top - 8
  }, [])

  if (error) {
    return (
      <div className="stage stage-message">
        <p>{error}</p>
      </div>
    )
  }

  const percent = Math.round((zoom ?? 1) * 100)
  const ready = doc && zoom !== null
  useScrollResume(scrollRef, !!ready, resume)

  return (
    <div className="stage stage-pdf" onPointerMove={wake}>
      {ready && sidebar && <PdfThumbnails doc={doc} sizes={sizes} current={currentPage} onGo={goToPage} />}
      <div className="pdf-main">
        <div
          ref={scrollRef}
          className={`pdf-scroll${a.spaceHeld ? ' panning' : ''}${dragging ? ' dragging' : ''}${highlightColor ? ' highlighting' : ''}`}
          style={highlightColor ? ({ '--highlight': highlightColor } as React.CSSProperties) : undefined}
          tabIndex={0}
          onScroll={onScroll}
          onPointerDownCapture={onPanStart}
          onPointerMove={onPanMove}
          onPointerUp={onPanEnd}
          onPointerCancel={onPanEnd}
          aria-label={file.name}
        >
          {ready && (
            <div className="pdf-column" style={{ width: columnWidth, height: layout.height }}>
              {layout.boxes.map((box, i) => (
                <PdfPage
                  key={i}
                  doc={doc}
                  index={i}
                  box={box}
                  left={pageLeft(i)}
                  zoom={zoom}
                  active={i >= firstActive && i <= lastActive}
                  size={sizes[i]}
                  marks={a.shownMarks[i]}
                  pen={a.pen}
                  edits={a.edits}
                  selectedId={a.selection?.page === i ? a.selection.mark.id : null}
                />
              ))}
            </div>
          )}
          {ready && <DoneAtEnd done={resume.done} />}
        </div>
        {!ready && <div className="spinner stage-spinner" aria-label="Loading" />}
        <SaveStatus copy={copy} />
        {ready && <Tour id="viewer" />}
        {ready && a.testMode && !a.marksHidden && <TestToolbar state={a.tools} onChange={a.setTools} steps={a.steps} selection={a.selection} onRecolor={(color) => a.selection && a.edits.update(a.selection.page, a.selection.mark.id, { color })} onSave={() => copy.save()} saving={copy.saving} onClose={() => a.setTestMode(false)} />}
        {ready && (
          <div className={`viewer-toolbar overlay${idle ? ' idle' : ''}`} onPointerEnter={wake} data-tour="viewer-toolbar">
            <TestModeButton on={a.testMode} onChange={a.setTestMode} />
            <NotesEyeButton a={a} />
            <span className="overlay-sep" />
            <button
              className={`overlay-btn${sidebar ? ' toggled' : ''}`}
              onClick={() => onSidebarChange(!sidebar)}
              title={sidebar ? 'Hide page thumbnails' : 'Show page thumbnails'}
              aria-label="Page thumbnails"
              data-tour="thumbnails"
              aria-pressed={sidebar}
            >
              <SidebarIcon />
            </button>
            <span className="overlay-sep" />
            <button className="overlay-btn" onClick={() => zoomBy(1 / ZOOM_STEP)} disabled={zoom <= MIN_ZOOM + 0.001} title={tip('zoomOut', 'Zoom out')} aria-label="Zoom out" data-tour="zoom">
              <MinusIcon />
            </button>
            <span className="zoom-percent" aria-live="polite" data-tour="zoom">
              {percent}%
            </span>
            <button className="overlay-btn" onClick={() => zoomBy(ZOOM_STEP)} disabled={zoom >= MAX_ZOOM - 0.001} title={tip('zoomIn', 'Zoom in')} aria-label="Zoom in" data-tour="zoom">
              <PlusIcon />
            </button>
            <span className="overlay-sep" />
            <button className="overlay-btn overlay-text-btn" onClick={fit} disabled={fitted.current} title={tip('fit', 'Fit to window')} data-tour="zoom">
              Fit
            </button>
            <button className="overlay-btn overlay-text-btn" onClick={() => zoomTo(1)} disabled={percent === 100} title={tip('actualSize', 'Actual size')} data-tour="zoom">
              100%
            </button>
            <span className="overlay-sep" />
            <PageNumber key={currentPage} current={currentPage} total={layout.boxes.length} onGo={goToPage} />
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * The selected text's rectangles, split per page and converted to that page's units (PDF points). Only rectangles
 * inside a page's text layer count, so the end-of-page filler and line breaks are left out.
 */
function selectionRectsByPage(selection: Selection, scroller: HTMLElement, sizes: Size[]): Map<number, Rect[]> {
  const pages = [...scroller.querySelectorAll<HTMLElement>('.pdf-page')].map((el) => ({
    index: Number(el.dataset.page) - 1,
    box: el.getBoundingClientRect()
  }))
  const out = new Map<number, Rect[]>()
  for (let i = 0; i < selection.rangeCount; i++) {
    const range = selection.getRangeAt(i)
    for (const node of textNodesIn(range)) {
      if (!node.parentElement?.closest('.textLayer')) continue
      const piece = document.createRange()
      piece.selectNodeContents(node)
      if (node === range.startContainer) piece.setStart(node, range.startOffset)
      if (node === range.endContainer) piece.setEnd(node, range.endOffset)
      for (const r of piece.getClientRects()) {
        const cx = r.left + r.width / 2
        const cy = r.top + r.height / 2
        const page = pages.find((p) => cx >= p.box.left && cx <= p.box.right && cy >= p.box.top && cy <= p.box.bottom)
        const size = page && sizes[page.index]
        if (!page || !size) continue
        const sx = size.width / page.box.width
        const sy = size.height / page.box.height
        const list = out.get(page.index) ?? []
        list.push({ x: (r.left - page.box.left) * sx, y: (r.top - page.box.top) * sy, width: r.width * sx, height: r.height * sy })
        out.set(page.index, list)
      }
    }
  }
  return out
}

/** Text nodes touched by a range (only non-empty ones). */
function textNodesIn(range: Range): Text[] {
  const root = range.commonAncestorContainer
  if (root.nodeType === Node.TEXT_NODE) return [root as Text]
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (range.intersectsNode(n) && n.textContent?.trim()) nodes.push(n as Text)
  }
  return nodes
}

/** "3 / 100": shows the current page; type a number and press Enter to jump there. */
function PageNumber({ current, total, onGo }: { current: number; total: number; onGo: (page: number) => void }) {
  const [text, setText] = useState(String(current))
  return (
    <label className="page-number" title="Page" data-tour="page-number">
      <input
        className="page-input"
        value={text}
        inputMode="numeric"
        aria-label="Page number"
        onChange={(e) => setText(e.target.value.replace(/\D/g, ''))}
        onFocus={(e) => e.target.select()}
        onBlur={() => setText(String(current))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && text) {
            onGo(Number(text))
            e.currentTarget.blur()
          } else if (e.key === 'Escape') {
            e.stopPropagation()
            e.currentTarget.blur()
          }
        }}
        // Room for every digit of the last page plus the side padding and border, so "146" is never cut.
        style={{ width: `calc(${Math.max(2, String(total).length) + 0.6}ch + 12px)` }}
      />
      <span className="page-total">/ {total}</span>
    </label>
  )
}
