import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { DoneAtEnd, useScrollResume, type Resume } from './resume'
import type { ShortcutId } from '../../shared/shortcuts'
import type { FileEntry } from '../../shared/types'
import { pressed, tip } from '../app/shortcuts'
import { dialogOpen, isTyping, useWindowKeys } from '../app/keys'
import { NotesEyeButton, TestModeButton, TestToolbar, type NotesBar } from '../annotate/TestToolbar'
import { mergeLineRects } from '../annotate/model'
import type { Annotations } from '../annotate/useAnnotations'
import { SaveStatus } from '../annotate/SaveStatus'
import { useSaveCopy, type ViewerSession } from '../annotate/useSaveCopy'
import { MinusIcon, PlusIcon, SidebarIcon } from '../components/icons'
import { openPdf } from './pdf'
import { PdfPage } from './PdfPage'
import { PdfThumbnails } from './PdfThumbnails'
import { FindBar } from './FindBar'
import { MAX_FINDS, findInPage, findPattern, type FindHit, type PageFind } from './pdfFind'
import { pageText, textItems } from './pdfText'
import { selectionBoxes, selectionRectsByPage } from './pdfSelection'
import { autoZoom, layoutPages, pageAt, pageZoom, pagesInView } from './pdfLayout'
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

/** A Ctrl+F find, with the top left of its first letter on its page (PDF points, top-down) to scroll to. */
interface Hit extends FindHit {
  x: number
  y: number
}

/** Pages read between updates of the find count while Ctrl+F works through a long file. */
const FIND_BATCH = 8

interface Props {
  file: FileEntry
  /** Page thumbnails sidebar shown (remembered in settings). */
  sidebar: boolean
  onSidebarChange: (shown: boolean) => void
  /** One page at a time (remembered in settings): each page fits the window; wheel and arrows go a whole page. */
  onePage?: boolean
  onOnePageChange?: (on: boolean) => void
  notesBar?: NotesBar
  annotations: Annotations
  session: ViewerSession
  /** Reopening at the same place, and Done at the end. */
  resume?: Resume
}

/**
 * PDF viewer: pages in one scrolling column, drawn only near the screen. Wheel scrolls, Ctrl+wheel or +/− zooms
 * (25–400%), text can be selected and copied. Optional sidebar with page thumbnails.
 */
export function PdfViewer({ file, sidebar, onSidebarChange, onePage = false, onOnePageChange, annotations: a, notesBar, session, resume = {} }: Props) {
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

  const layout = useMemo(() => layoutPages(sizes, zoom ?? 1, onePage, stage.height), [sizes, zoom, onePage, stage.height])
  // The zoom that fits: the whole page in one-page mode (the page on screen), else the usual opening zoom.
  const currentPageRef = useRef(1)
  const fitZoom = (stageSize: Size) => (onePage ? pageZoom(sizes[currentPageRef.current - 1] ?? sizes[0], stageSize) : autoZoom(sizes[0], stageSize))
  const layoutRef = useRef(layout)
  layoutRef.current = layout
  const sizesRef = useRef(sizes)
  sizesRef.current = sizes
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
      // One page at a time keeps the page in the middle of the window; else the top of the view stays put.
      if (zoom !== null) anchor.current ??= onePage ? anchorAt(stage.width / 2, stage.height / 2) : anchorAt(0, 0)
      setZoom(fitZoom(stage))
    }
    // Only window size, page sizes and switching one page at a time trigger a refit.
  }, [sizes, stage, onePage])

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
    anchor.current = onePage ? anchorAt(stage.width / 2, stage.height / 2) : anchorAt(0, 0)
    fitted.current = true
    setZoom(fitZoom(stage))
  }, [anchorAt, sizes, stage, onePage])

  /**
   * One page at a time: the page `by` pages on from the one in the middle of the window (or the first or last),
   * centred; one taller than the window shows its top going on, its bottom going back. Past the last page goes to
   * Done, when the file has it.
   */
  const hasDone = !!resume.done
  const stepPage = useCallback(
    (by: number | 'first' | 'last') => {
      const el = scrollRef.current
      const { boxes } = layoutRef.current
      if (!el || !boxes.length) return
      const last = boxes[boxes.length - 1]
      const middle = el.scrollTop + el.clientHeight / 2
      const now = middle > last.top + last.height ? boxes.length : pageAt(boxes, middle)
      const to = by === 'first' ? 0 : by === 'last' ? boxes.length - 1 : now + by
      if (to >= boxes.length) {
        if (hasDone) el.scrollTop = el.scrollHeight
        return
      }
      const box = boxes[Math.max(0, to)]
      const back = typeof by === 'number' && by < 0
      el.scrollTop = box.height > el.clientHeight ? (back ? box.top + box.height - el.clientHeight : box.top) : box.top + box.height / 2 - el.clientHeight / 2
    },
    [hasDone]
  )

  /** One page at a time, a page taller than the window: whether the view is at its top (going back) or bottom. */
  const atPageEdge = (el: HTMLElement, back: boolean): boolean => {
    const { boxes } = layoutRef.current
    const box = boxes[pageAt(boxes, el.scrollTop + el.clientHeight / 2)]
    if (!box || box.height <= el.clientHeight + 1) return true
    return back ? el.scrollTop <= box.top + 1 : el.scrollTop + el.clientHeight >= box.top + box.height - 1
  }

  // Ctrl+wheel zooms at the mouse; a plain wheel scrolls as usual, or one page at a time a whole page per turn.
  // Needs a non-passive listener.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    let stepped = 0
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) {
        if (!onePage || e.shiftKey || Math.abs(e.deltaY) < Math.abs(e.deltaX) || !atPageEdge(el, e.deltaY < 0)) return
        e.preventDefault()
        // One step per turn of the wheel: the small ticks after it (touchpads, fast wheels) wait a moment.
        if (Math.abs(e.deltaY) < 4 || e.timeStamp - stepped < 300) return
        stepped = e.timeStamp
        stepPage(e.deltaY > 0 ? 1 : -1)
        return
      }
      e.preventDefault()
      const unit = e.deltaMode === 1 ? LINE_PX : 1
      const rect = el.getBoundingClientRect()
      zoomBy(Math.exp(-e.deltaY * unit * 0.0015), e.clientX - rect.left, e.clientY - rect.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomBy, onePage, stepPage])

  /** Switches one page at a time on or off, keeping the page on screen in the middle. */
  function toggleOnePage() {
    const el = scrollRef.current
    if (el) anchor.current = { index: currentPageRef.current - 1, fx: 0.5, fy: 0.5, px: el.clientWidth / 2, py: el.clientHeight / 2 }
    fitted.current = true
    onOnePageChange?.(!onePage)
  }

  // Keys from Settings: zoom in and out, fit, actual size. Arrows, Page Up/Down, Home/End scroll natively.
  useWindowKeys((e) => {
    if (zoom === null) return
    // Ctrl+F opens the find box (with the selected words in it, if any); F3 and Shift+F3 step through the finds.
    if (e.ctrlKey && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f' && !dialogOpen()) {
      e.preventDefault()
      const selected = window.getSelection()?.toString().trim().replace(/\s+/g, ' ') ?? ''
      const picked = selected.length <= 100 && scrollRef.current?.contains(window.getSelection()?.anchorNode ?? null) ? selected : ''
      setFind((f) => ({ open: true, query: picked || f.query, focus: f.focus + 1 }))
      return
    }
    if (e.key === 'F3' && find.open) {
      e.preventDefault()
      stepFind(e.shiftKey ? -1 : 1)
      return
    }
    if (isTyping(e)) return
    // One page at a time: arrows, Page Up/Down and Space go a whole page (Up and Down scroll a page taller than the
    // window first); Home and End go to the first and last page. Space stays the pan key in notes mode.
    if (onePage && !e.ctrlKey && !e.altKey && !e.metaKey && !dialogOpen() && scrollRef.current) {
      const space = e.key === ' ' && !a.testMode
      const by =
        e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown' || (space && !e.shiftKey)
          ? 1
          : e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp' || (space && e.shiftKey)
            ? -1
            : e.key === 'Home'
              ? 'first'
              : e.key === 'End'
                ? 'last'
                : null
      if (by !== null && !((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !atPageEdge(scrollRef.current, by === -1))) {
        e.preventDefault()
        stepPage(by)
        return
      }
    }
    const actions: [ShortcutId, () => void][] = [
      ['onePage', toggleOnePage],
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

  // Esc closes the find box first, before it would go back from the file.
  useWindowKeys(
    (e) => {
      if (e.key !== 'Escape' || !find.open || dialogOpen()) return
      e.stopPropagation()
      closeFind()
    },
    { capture: true }
  )

  // Arrow keys and Page Up/Down work as soon as the PDF opens.
  useEffect(() => {
    if (doc) scrollRef.current?.focus({ preventScroll: true })
  }, [doc])

  // The selection, drawn by the app and fitted to the selected letters (pdfSelection.ts); redrawn as it changes and
  // after a zoom, once the pages are drawn again at the new size.
  const [selected, setSelected] = useState(() => selectionBoxes(null, null))
  useEffect(() => {
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setSelected(selectionBoxes(window.getSelection(), scrollRef.current)))
    }
    document.addEventListener('selectionchange', update)
    const timer = setTimeout(update, 400)
    return () => {
      document.removeEventListener('selectionchange', update)
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [layout])

  // Ctrl+F: the search, its finds across the file, and the one the arrows are on.
  const [find, setFind] = useState({ open: false, query: '', focus: 0 })
  const [hits, setHits] = useState<Hit[]>([])
  const [hitIndex, setHitIndex] = useState(0)
  const [searching, setSearching] = useState(false)

  /** Scrolls a find into view, unless it's already well on screen. */
  const showHit = useCallback((hit: Hit) => {
    const el = scrollRef.current
    const { boxes, width } = layoutRef.current
    const box = boxes[hit.page]
    const size = sizesRef.current[hit.page]
    if (!el || !box || !size) return
    const s = box.height / size.height
    const top = box.top + hit.y * s
    if (top < el.scrollTop + 40 || top > el.scrollTop + el.clientHeight - 80) el.scrollTop = top - el.clientHeight / 3
    const left = Math.floor((Math.max(width, el.clientWidth) - box.width) / 2) + hit.x * s
    if (left < el.scrollLeft + 20 || left > el.scrollLeft + el.clientWidth - 80) el.scrollLeft = left - el.clientWidth / 3
  }, [])

  // Search every page, a few at a time, so the count grows while a long file is read. Starts at the page on screen.
  useEffect(() => {
    setHits([])
    setHitIndex(0)
    const pattern = find.open ? findPattern(find.query) : null
    setSearching(!!(doc && pattern))
    if (!doc || !pattern) return
    let cancelled = false
    const timer = setTimeout(async () => {
      const found: Hit[] = []
      const from = currentPageRef.current - 1
      let placed = false
      for (let i = 0; i < doc.numPages && found.length < MAX_FINDS; i++) {
        try {
          const [text, page] = await Promise.all([pageText(doc, i), doc.getPage(i + 1)])
          if (cancelled) return
          const items = textItems(text)
          const view = page.getViewport({ scale: 1 })
          for (const hit of findInPage(items, pattern, i, MAX_FINDS - found.length)) {
            const first = items[hit.parts[0].item]
            const [x, y] = view.convertToViewportPoint(first.transform[4], first.transform[5] + first.height)
            found.push({ ...hit, x, y })
          }
        } catch {
          // A page whose text can't be read has no finds.
        }
        if (cancelled) return
        const last = i === doc.numPages - 1 || found.length >= MAX_FINDS
        if (i % FIND_BATCH === FIND_BATCH - 1 || last) {
          setHits([...found])
          // Go to the first find from the page on screen on, as soon as the search has got that far.
          const next = found.findIndex((h) => h.page >= from)
          if (!placed && (next >= 0 || (last && found.length))) {
            placed = true
            setHitIndex(Math.max(0, next))
            showHit(found[Math.max(0, next)])
          }
        }
      }
      setSearching(false)
    }, 150)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [doc, find.open, find.query, showHit])

  function stepFind(by: 1 | -1) {
    if (!hits.length) return
    const next = (hitIndex + by + hits.length) % hits.length
    setHitIndex(next)
    showHit(hits[next])
  }

  function closeFind() {
    setFind((f) => ({ ...f, open: false }))
    scrollRef.current?.focus({ preventScroll: true })
  }

  // Each page gets only its own finds, so a step only redraws the pages it touches.
  const findsByPage = useMemo(() => {
    const out = new Map<number, PageFind[]>()
    hits.forEach((hit, i) => {
      const list = out.get(hit.page) ?? []
      list.push({ parts: hit.parts, current: i === hitIndex })
      out.set(hit.page, list)
    })
    return out
  }, [hits, hitIndex])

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
  currentPageRef.current = currentPage

  // Stable, so the thumbnails don't all re-render on every scroll.
  const goToPage = useCallback((page: number) => {
    const el = scrollRef.current
    const boxes = layoutRef.current.boxes
    const box = boxes[Math.min(boxes.length, Math.max(1, page)) - 1]
    if (!el || !box) return
    el.scrollTop = onePageRef.current && box.height <= el.clientHeight ? box.top + box.height / 2 - el.clientHeight / 2 : box.top - 8
  }, [])
  const onePageRef = useRef(onePage)
  onePageRef.current = onePage

  const percent = Math.round((zoom ?? 1) * 100)
  const ready = doc && zoom !== null
  // Before the early return below: a PDF that fails to load sets `error` after the first render, and the hooks
  // must stay the same in number every render.
  useScrollResume(scrollRef, !!ready && !error, resume)

  if (error) {
    return (
      <div className="stage stage-message">
        <p>{error}</p>
      </div>
    )
  }

  return (
    <div className="stage stage-pdf" onPointerMove={wake}>
      {ready && sidebar && <PdfThumbnails doc={doc} sizes={sizes} current={currentPage} onGo={goToPage} />}
      <div className="pdf-main">
        <div
          ref={scrollRef}
          className={`pdf-scroll${onePage ? ' one-page' : ''}${a.spaceHeld ? ' panning' : ''}${dragging ? ' dragging' : ''}${highlightColor ? ' highlighting' : ''}`}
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
                  finds={findsByPage.get(i)}
                  selected={selected.get(i)}
                />
              ))}
            </div>
          )}
          {ready && <DoneAtEnd done={resume.done} />}
        </div>
        {!ready && <div className="spinner stage-spinner" aria-label="Loading" />}
        {ready && find.open && (
          <FindBar
            query={find.query}
            onQuery={(query) => setFind((f) => ({ ...f, query }))}
            count={hits.length}
            current={hitIndex}
            searching={searching}
            focusKey={find.focus}
            onStep={stepFind}
            onClose={closeFind}
          />
        )}
        <SaveStatus copy={copy} />
        {ready && <Tour id="viewer" />}
        {ready && a.testMode && !a.marksHidden && <TestToolbar state={a.tools} onChange={a.setTools} steps={a.steps} selection={a.selection} onRecolor={(color) => a.selection && a.edits.update(a.selection.page, a.selection.mark.id, { color })} onSave={() => copy.save()} saving={copy.saving} onClose={() => a.setTestMode(false)} bar={notesBar} />}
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
            {onOnePageChange && (
              <button
                className={`overlay-btn overlay-text-btn${onePage ? ' toggled' : ''}`}
                onClick={toggleOnePage}
                title={tip('onePage', onePage ? 'Show all pages in one scroll' : 'One page at a time: each page fits the window, and the wheel or arrows go a whole page')}
                aria-pressed={onePage}
                data-tour="one-page"
              >
                1 page
              </button>
            )}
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
