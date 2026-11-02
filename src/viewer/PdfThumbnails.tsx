import { memo, useEffect, useMemo, useRef } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { Size } from './zoom'

const THUMB_WIDTH = 124
/** Let the main pages draw first when a PDF opens. */
const START_DELAY_MS = 300

/** Runs drawing jobs one at a time, so thumbnails never compete with each other (or much with the main pages). */
function createQueue() {
  let chain: Promise<void> = new Promise((r) => setTimeout(r, START_DELAY_MS))
  return (job: () => Promise<void>) => {
    chain = chain.then(job, job)
  }
}

interface Props {
  doc: PDFDocumentProxy
  /** Page sizes in PDF points. */
  sizes: Size[]
  /** Current page, 1-based. */
  current: number
  onGo: (page: number) => void
}

/** Sidebar with a small picture of every page. Thumbnails are drawn once they scroll into the sidebar. */
export function PdfThumbnails({ doc, sizes, current, onGo }: Props) {
  const listRef = useRef<HTMLElement>(null)
  const enqueue = useMemo(() => createQueue(), [doc])

  // Keep the current page's thumbnail in view (without scrolling anything outside the sidebar).
  useEffect(() => {
    const list = listRef.current
    const thumb = list?.querySelector<HTMLElement>(`[data-thumb="${current}"]`)
    if (!list || !thumb) return
    const top = thumb.offsetTop - list.offsetTop
    const bottom = top + thumb.offsetHeight
    if (top < list.scrollTop + 8) list.scrollTop = top - 8
    else if (bottom > list.scrollTop + list.clientHeight - 8) list.scrollTop = bottom - list.clientHeight + 8
  }, [current])

  return (
    <nav ref={listRef} className="pdf-thumbs" aria-label="Pages">
      {sizes.map((size, i) => (
        <Thumbnail key={i} doc={doc} index={i} size={size} selected={i + 1 === current} listRef={listRef} enqueue={enqueue} onGo={onGo} />
      ))}
    </nav>
  )
}

interface ThumbnailProps {
  doc: PDFDocumentProxy
  index: number
  size: Size
  selected: boolean
  listRef: React.RefObject<HTMLElement | null>
  enqueue: (job: () => Promise<void>) => void
  onGo: (page: number) => void
}

const Thumbnail = memo(function Thumbnail({ doc, index, size, selected, listRef, enqueue, onGo }: ThumbnailProps) {
  const holder = useRef<HTMLSpanElement>(null)
  const height = Math.round((THUMB_WIDTH * size.height) / size.width)

  useEffect(() => {
    const el = holder.current!
    let cancelled = false
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        observer.disconnect()
        enqueue(async () => {
          if (cancelled) return
          try {
            const page = await doc.getPage(index + 1)
            if (cancelled) return
            const viewport = page.getViewport({ scale: THUMB_WIDTH / page.getViewport({ scale: 1 }).width })
            const out = window.devicePixelRatio || 1
            const canvas = document.createElement('canvas')
            canvas.width = Math.floor(viewport.width * out)
            canvas.height = Math.floor(viewport.height * out)
            await page.render({ canvas, viewport, transform: out === 1 ? undefined : [out, 0, 0, out, 0, 0] }).promise
            if (!cancelled) el.replaceChildren(canvas)
          } catch {
            // Closed document or a damaged page: leave the blank thumbnail.
          }
        })
      },
      { root: listRef.current, rootMargin: '300px 0px' }
    )
    observer.observe(el)
    return () => {
      cancelled = true
      observer.disconnect()
    }
  }, [doc, index, enqueue, listRef])

  return (
    <button
      className={`pdf-thumb${selected ? ' selected' : ''}`}
      data-thumb={index + 1}
      onClick={() => onGo(index + 1)}
      aria-label={`Page ${index + 1}`}
      aria-current={selected ? 'page' : undefined}
    >
      <span ref={holder} className="pdf-thumb-image" style={{ width: THUMB_WIDTH, height }} />
      <span className="pdf-thumb-number">{index + 1}</span>
    </button>
  )
})
