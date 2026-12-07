import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { TextLayer, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist'
import { AnnotationLayer } from '../annotate/AnnotationLayer'
import { pdfLinks, type PdfLink } from './pdfLinks'
import type { PageFind } from './pdfFind'
import { pageText, textItems } from './pdfText'
import { bodyTextSize, type TextRun } from '../annotate/textSize'
import type { SelectedBox } from './pdfSelection'
import type { Mark, Pen } from '../annotate/model'
import type { MarkEdits } from '../annotate/useAnnotations'
import { MAX_CANVAS_PIXELS } from './pdf'
import { CSS_UNITS, type PageBox } from './pdfLayout'
import { usePixelRatio } from './usePixelRatio'
import type { Size } from './zoom'

/** Wait after a zoom change before re-drawing, so a quick series of zoom steps only draws once. */
const RERENDER_DELAY_MS = 120

interface Props {
  doc: PDFDocumentProxy
  index: number
  box: PageBox
  left: number
  zoom: number
  /** Only active pages (on screen or just next to it) draw their canvas and text layer. */
  active: boolean
  /** Page size in PDF points; marks are stored in these units. */
  size: Size
  marks: Mark[] | undefined
  pen: Pen | null
  edits: MarkEdits
  selectedId: string | null
  /** Ctrl+F finds on this page. */
  finds?: PageFind[]
  /** The selected text on this page, fitted to its letters (pdfSelection.ts). */
  selected?: SelectedBox[]
}

/** A find drawn on the page, in % of the page so it follows the zoom. */
interface FindBox {
  left: number
  top: number
  width: number
  height: number
  current: boolean
}

/**
 * One PDF page: a canvas drawn at screen resolution plus pdf.js's invisible text layer on top for selecting text.
 * While a new zoom level is drawing, the previous canvas stays visible, stretched to the new size.
 */
export const PdfPage = memo(function PdfPage({ doc, index, box, left, zoom, active, size, marks, pen, edits, selectedId, finds, selected }: Props) {
  const canvasHolder = useRef<HTMLDivElement>(null)
  const textHolder = useRef<HTMLDivElement>(null)
  const textLayer = useRef<TextLayer | null>(null)
  const [failed, setFailed] = useState(false)
  // Whether the page has real (selectable) text; null until the text layer has been read once.
  const [hasText, setHasText] = useState<boolean | null>(null)
  // The page's links (web links and links to another page), read once the page is near the screen.
  const [links, setLinks] = useState<PdfLink[]>([])
  // Goes up each time the text layer has been built, so the finds are measured again on the new spans.
  const [layerBuilt, setLayerBuilt] = useState(0)
  const [findBoxes, setFindBoxes] = useState<FindBox[]>([])
  const scale = zoom * CSS_UNITS
  const pixelRatio = usePixelRatio()
  // The page's text runs in PDF points, so a text box can match the size of the question text near it.
  const runs = useRef<TextRun[]>([])
  useEffect(() => {
    if (!active) return
    let cancelled = false
    Promise.all([doc.getPage(index + 1), pageText(doc, index)])
      .then(([page, text]) => {
        if (cancelled) return
        const viewport = page.getViewport({ scale: 1 })
        runs.current = textItems(text).map((item) => {
          const [, , c, d, e, f] = item.transform
          const size = Math.hypot(c, d)
          const [, baseline] = viewport.convertToViewportPoint(e, f)
          return { y: baseline - size / 2, size, letters: item.str.trim().length }
        })
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [doc, index, active])
  const textSizeAt = useCallback((y: number) => bodyTextSize(runs.current, y), [])

  // Draw the canvas (again after each zoom change, and when the interface size changes the screen resolution).
  useEffect(() => {
    const holder = canvasHolder.current!
    if (!active) {
      // Free the memory of pages far off screen.
      const old = holder.firstChild as HTMLCanvasElement | null
      if (old) old.width = old.height = 0
      holder.replaceChildren()
      return
    }
    let task: RenderTask | null = null
    let cancelled = false
    const draw = async () => {
      try {
        const page = await doc.getPage(index + 1)
        if (cancelled) return
        const viewport = page.getViewport({ scale })
        const pixels = viewport.width * viewport.height
        const out = Math.min(pixelRatio, Math.sqrt(MAX_CANVAS_PIXELS / pixels))
        const canvas = document.createElement('canvas')
        canvas.width = Math.floor(viewport.width * out)
        canvas.height = Math.floor(viewport.height * out)
        task = page.render({ canvas, viewport, transform: out === 1 ? undefined : [out, 0, 0, out, 0, 0] })
        await task.promise
        if (cancelled) return
        const old = holder.firstChild as HTMLCanvasElement | null
        if (old) old.width = old.height = 0
        holder.replaceChildren(canvas)
      } catch (e) {
        if (!cancelled && (e as Error)?.name !== 'RenderingCancelledException') setFailed(true)
      }
    }
    const timer = setTimeout(draw, holder.firstChild ? RERENDER_DELAY_MS : 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
      task?.cancel()
    }
  }, [doc, index, scale, active, pixelRatio])

  // Build the text layer once per activation; zooming only rescales it (see the CSS variables below).
  useEffect(() => {
    if (!active) return
    const container = textHolder.current!
    let cancelled = false
    // The page's text with touching pieces joined, so a word whose Polish letters come from another font is one span.
    Promise.all([doc.getPage(index + 1), pageText(doc, index)])
      .then(([page, text]) => {
        if (cancelled) return
        const layer = new TextLayer({ textContentSource: text, container, viewport: page.getViewport({ scale }) })
        textLayer.current = layer
        return layer.render().then(() => {
          if (cancelled) return
          setHasText(!!container.textContent?.trim())
          // Lets a selection drag past the last line without jumping back to the top of the page.
          const end = document.createElement('div')
          end.className = 'endOfContent'
          container.append(end)
          setLayerBuilt((n) => n + 1)
        })
      })
      .catch(() => {
        // A page without usable text just can't be selected; the canvas still shows it.
        if (!cancelled) setHasText(false)
      })
    return () => {
      cancelled = true
      textLayer.current?.cancel()
      textLayer.current = null
      container.replaceChildren()
    }
    // `scale` is left out on purpose: a zoom change must not rebuild the layer.
  }, [doc, index, active])

  // Measure the finds on the text layer's spans; stored in % of the page, so zooming doesn't need a new measure.
  useLayoutEffect(() => {
    const layer = textLayer.current
    const page = textHolder.current?.parentElement
    if (!active || !finds?.length || !layer || !page) return setFindBoxes([])
    const pr = page.getBoundingClientRect()
    const out: FindBox[] = []
    for (const find of finds) {
      for (const part of find.parts) {
        const node = layer.textDivs[part.item]?.firstChild
        if (!(node instanceof Text)) continue
        const range = document.createRange()
        range.setStart(node, Math.min(part.from, node.length))
        range.setEnd(node, Math.min(part.to, node.length))
        for (const r of range.getClientRects()) {
          out.push({
            left: ((r.left - pr.left) / pr.width) * 100,
            top: ((r.top - pr.top) / pr.height) * 100,
            width: (r.width / pr.width) * 100,
            height: (r.height / pr.height) * 100,
            current: find.current
          })
        }
      }
    }
    setFindBoxes(out)
  }, [finds, layerBuilt, active])

  useEffect(() => {
    if (!active) return
    let cancelled = false
    doc
      .getPage(index + 1)
      .then(async (page) => {
        const view = page.getViewport({ scale: 1 })
        const pageOf = async (dest: unknown): Promise<number | null> => {
          const explicit = typeof dest === 'string' ? await doc.getDestination(dest) : dest
          const target = Array.isArray(explicit) ? explicit[0] : null
          if (typeof target === 'number') return target
          return target && typeof target === 'object' ? doc.getPageIndex(target as Parameters<PDFDocumentProxy['getPageIndex']>[0]) : null
        }
        const found = await pdfLinks(await page.getAnnotations({ intent: 'display' }), (r) => [...view.convertToViewportPoint(r[0], r[1]), ...view.convertToViewportPoint(r[2], r[3])] as number[], view, pageOf)
        if (!cancelled) setLinks(found)
      })
      .catch(() => {
        // A page whose links can't be read just has none.
      })
    return () => {
      cancelled = true
    }
  }, [doc, index, active])

  function followLink(e: React.MouseEvent, link: PdfLink) {
    e.preventDefault()
    e.stopPropagation()
    if (link.url) void window.api.openLink(link.url)
    else if (link.page !== undefined) {
      const holder = (e.currentTarget as HTMLElement).closest('.pdf-page')?.parentElement
      holder?.querySelector<HTMLElement>(`.pdf-page[data-page="${link.page + 1}"]`)?.scrollIntoView({ block: 'start' })
    }
  }

  // While dragging a selection, the end-of-content block covers the page (pdf.js does the same).
  function onPointerDown() {
    const container = textHolder.current!
    container.classList.add('selecting')
    window.addEventListener('pointerup', () => container.classList.remove('selecting'), { once: true })
  }

  // On pages with text the highlighter works by selecting text (see PdfViewer), so the marks layer lets the mouse
  // through; on scanned pages it draws freehand like the pen.
  const drawPen = pen?.kind === 'highlighter' && hasText !== false ? null : pen

  return (
    <div
      className="pdf-page"
      data-page={index + 1}
      style={
        {
          top: box.top,
          left,
          width: box.width,
          height: box.height,
          '--scale-factor': scale,
          '--total-scale-factor': scale,
          '--scale-round-x': '1px',
          '--scale-round-y': '1px'
        } as React.CSSProperties
      }
    >
      <div ref={canvasHolder} className="pdf-canvas" />
      {findBoxes.length > 0 && (
        <div className="pdf-finds" aria-hidden="true">
          {findBoxes.map((b, i) => (
            <div key={i} className={`pdf-find${b.current ? ' current' : ''}`} style={{ left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, height: `${b.height}%` }} />
          ))}
        </div>
      )}
      {selected && (
        <div className="pdf-selection" aria-hidden="true">
          {selected.map((b, i) => (
            <div key={i} style={{ left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, height: `${b.height}%` }} />
          ))}
        </div>
      )}
      <div ref={textHolder} className="textLayer" onPointerDown={onPointerDown} />
      {active && !pen && links.length > 0 && (
        <div className="pdf-links">
          {links.map((link, i) => (
            <a
              key={i}
              href={link.url ?? `#page-${(link.page ?? 0) + 1}`}
              className="pdf-link"
              title={link.url ?? `Go to page ${(link.page ?? 0) + 1}`}
              style={{ left: `${link.left}%`, top: `${link.top}%`, width: `${link.width}%`, height: `${link.height}%` }}
              onClick={(e) => followLink(e, link)}
              draggable={false}
            />
          ))}
        </div>
      )}
      {(active || marks) && <AnnotationLayer page={index} size={size} scale={scale} marks={marks} pen={drawPen} edits={edits} selectedId={selectedId} textSizeAt={textSizeAt} />}
      {failed && <p className="pdf-page-error">This page could not be shown.</p>}
    </div>
  )
})
