import type { Resume } from './resume'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ShortcutId } from '../../shared/shortcuts'
import { fileUrl, type FileEntry, type Rotation } from '../../shared/types'
import { pressed, tip } from '../app/shortcuts'
import { dialogOpen, isTyping, useWindowKeys } from '../app/keys'
import { AnnotationLayer } from '../annotate/AnnotationLayer'
import { NotesEyeButton, TestModeButton, TestToolbar, type NotesBar } from '../annotate/TestToolbar'
import type { Annotations } from '../annotate/useAnnotations'
import { SaveStatus } from '../annotate/SaveStatus'
import { useSaveCopy, type ViewerSession } from '../annotate/useSaveCopy'
import { ExportIcon, MinusIcon, PlusIcon, RotateIcon } from '../components/icons'
import { Toast, useToast } from '../components/Toast'
import { exportNotes } from '../annotate/exportNotes'
import { errorText } from '../app/errorText'
import { nextTurn, turnedSize } from './rotation'
import { useIdle } from './useIdle'
import { MAX_ZOOM, ZOOM_STEP, clampView, fitScale, fitView, minScale, panBy, zoomAt, type Size, type View } from './zoom'
import { Tour } from '../tour/Tour'

const IDLE_MS = 2000
const LINE_PX = 16

interface Props {
  file: FileEntry
  annotations: Annotations
  /** Where the notes-mode toolbar sits, and moving it. */
  notesBar?: NotesBar
  session: ViewerSession
  /** Done (an image has no end to scroll to: it sits on the toolbar). */
  resume?: Resume
  /** How far it is turned on screen (the file is never changed), and turning it. */
  rotation?: Rotation
  onRotate?: (rotation: Rotation) => void
}

/**
 * PNG/JPG viewer: opens fitted; Ctrl+wheel or +/− to zoom (25–400%), drag or wheel to pan; R or the turn button turns
 * it a quarter to the right. Zoom and pan work on the turned size; the picture and its marks turn together, and marks
 * stay in the picture's own units, so saved notes and exported copies don't depend on the turn.
 */
export function ImageViewer({ file, annotations: a, notesBar, session, resume = {}, rotation = 0, onRotate }: Props) {
  const stageRef = useRef<HTMLDivElement>(null)
  // The picture's own size, and its size on screen once turned (what zoom and pan work with).
  const [natural, setImage] = useState<Size | null>(null)
  const image = natural && turnedSize(natural, rotation)
  const [stage, setStage] = useState<Size>({ width: 0, height: 0 })
  const [view, setView] = useState<View>({ scale: 1, x: 0, y: 0 })
  const [failed, setFailed] = useState(false)
  const [dragging, setDragging] = useState(false)
  // The zoom toolbar hides itself after a moment without mouse movement.
  const [idle, wake] = useIdle(IDLE_MS)
  // While true, the image is refitted whenever the window is resized.
  const fitted = useRef(true)
  const viewRef = useRef(view)
  viewRef.current = view
  const copy = useSaveCopy(file, a, session)
  // Export: a copy with the marks in, turned as shown, in "Import-export notes" (the original never changes).
  const [exported, setExported] = useToast<{ text: string; error: boolean }>(null)
  const [exporting, setExporting] = useState(false)
  async function exportCopy() {
    if (exporting) return
    // Unsaved marks are saved first, so the copy has them (Save may ask about replacing notes; then it waits).
    if (a.unsaved && !(await copy.save())) return
    setExporting(true)
    try {
      setExported({ text: `Exported to ${await exportNotes({ ...file, path: session.original })}`, error: false })
    } catch (e) {
      const message = errorText(e)
      setExported({ text: `Couldn’t export: ${/EBUSY|EPERM/.test(message) ? 'the exported file is open in another program. Close it and try again.' : message}`, error: true })
    } finally {
      setExporting(false)
    }
  }

  // Track the stage size.
  useLayoutEffect(() => {
    const el = stageRef.current!
    const measure = () => setStage({ width: el.clientWidth, height: el.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Fit on open, refit on resize while still fitted, otherwise just keep the image in bounds. A new turn fits again.
  const imageKey = image ? `${image.width}x${image.height}` : ''
  const lastTurn = useRef(rotation)
  useLayoutEffect(() => {
    if (!image || !stage.width) return
    if (lastTurn.current !== rotation) {
      lastTurn.current = rotation
      fitted.current = true
    }
    setView((v) => (fitted.current ? fitView(image, stage) : clampView(v, image, stage)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageKey, stage, rotation])

  const apply = useCallback(
    (next: (v: View) => View) => {
      if (!image) return
      setView((v) => {
        const n = next(v)
        // Still "fitted" if this left it at fit size (e.g. zooming out at the floor).
        fitted.current = Math.abs(n.scale - fitScale(image, stage)) < 0.001
        return n
      })
    },
    [image, stage]
  )

  const zoomBy = useCallback(
    (factor: number, px = stage.width / 2, py = stage.height / 2) => {
      if (image) apply((v) => zoomAt(v, v.scale * factor, px, py, image, stage))
    },
    [apply, image, stage]
  )

  const fit = useCallback(() => image && apply(() => fitView(image, stage)), [apply, image, stage])
  const turn = useCallback(() => onRotate?.(nextTurn(rotation)), [onRotate, rotation])
  const actualSize = useCallback(() => zoomBy(1 / viewRef.current.scale), [zoomBy])

  // Wheel (with or without Ctrl) = zoom at the mouse; Shift+wheel = pan sideways. Needs a non-passive listener.
  useEffect(() => {
    const el = stageRef.current!
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (!image) return
      const unit = e.deltaMode === 1 ? LINE_PX : 1
      const rect = el.getBoundingClientRect()
      if (e.shiftKey) {
        apply((v) => panBy(v, -(e.deltaY || e.deltaX) * unit, 0, image, stage))
      } else {
        zoomBy(Math.exp(-e.deltaY * unit * 0.0015), e.clientX - rect.left, e.clientY - rect.top)
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [apply, image, stage, zoomBy])

  // Keys from Settings: zoom in and out, fit, actual size. The arrows always pan.
  useWindowKeys((e) => {
    if (!image || isTyping(e)) return
    const pan = (dx: number, dy: number) => apply((v) => panBy(v, dx, dy, image, stage))
    const arrows: Record<string, () => void> = {
      ArrowLeft: () => pan(80, 0),
      ArrowRight: () => pan(-80, 0),
      ArrowUp: () => pan(0, 80),
      ArrowDown: () => pan(0, -80)
    }
    const keys: [ShortcutId, () => void][] = [
      ['zoomIn', () => zoomBy(ZOOM_STEP)],
      ['zoomOut', () => zoomBy(1 / ZOOM_STEP)],
      ['fit', fit],
      ['actualSize', actualSize],
      ['rotate', turn]
    ]
    const plain = !e.ctrlKey && !e.altKey && !e.metaKey
    const action = keys.find(([id]) => pressed(e, id))?.[1] ?? (plain ? arrows[e.key] : undefined)
    if (action && !dialogOpen()) {
      e.preventDefault()
      action()
    }
  })

  // Drag to pan.
  const last = useRef<{ x: number; y: number } | null>(null)
  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0 || (e.target as Element).closest('.viewer-toolbar, .test-toolbar, .annot-layer.drawing, .dialog-backdrop')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    last.current = { x: e.clientX, y: e.clientY }
    setDragging(true)
  }
  function onPointerMove(e: React.PointerEvent) {
    wake()
    if (!last.current || !image) return
    const dx = e.clientX - last.current.x
    const dy = e.clientY - last.current.y
    last.current = { x: e.clientX, y: e.clientY }
    apply((v) => panBy(v, dx, dy, image, stage))
  }
  function onPointerUp() {
    last.current = null
    setDragging(false)
  }

  // Double-click: zoom in to 100% (200% for small images) at the mouse, or back to fit.
  function onDoubleClick(e: React.MouseEvent) {
    if (!image || (e.target as Element).closest('.viewer-toolbar, .test-toolbar, .annot-layer.drawing, .dialog-backdrop')) return
    if (!fitted.current) return fit()
    const rect = e.currentTarget.getBoundingClientRect()
    const target = fitScale(image, stage) < 1 ? 1 : 2
    zoomBy(target / view.scale, e.clientX - rect.left, e.clientY - rect.top)
  }

  if (failed) {
    return (
      <div className="stage stage-message">
        <p>This image could not be opened. It may have been moved, deleted or damaged.</p>
      </div>
    )
  }

  const pannable = !!image && (image.width * view.scale > stage.width + 0.5 || image.height * view.scale > stage.height + 0.5)
  const atFit = !!image && Math.abs(view.scale - fitScale(image, stage)) < 0.001
  const percent = Math.round(view.scale * 100)

  return (
    <div
      ref={stageRef}
      className={`stage stage-zoom${pannable || a.spaceHeld ? ' pannable' : ''}${dragging ? ' dragging' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
    >
      {/* The picture and its marks in one box at the picture's own proportions, turned round its middle, centred in
          the turned size that zoom and pan work with. */}
      <div
        className="image-turn"
        style={
          natural && image
            ? {
                left: view.x + ((image.width - natural.width) * view.scale) / 2,
                top: view.y + ((image.height - natural.height) * view.scale) / 2,
                width: natural.width * view.scale,
                height: natural.height * view.scale,
                transform: rotation ? `rotate(${rotation}deg)` : undefined
              }
            : // Hidden until its size is known; never forced visible, so a tab in the background stays hidden.
              { visibility: 'hidden' }
        }
      >
        <img className="zoom-image" src={fileUrl(file.path)} alt={file.name} draggable={false} onLoad={(e) => setImage({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })} onError={() => setFailed(true)} />
        {natural && (
          <div className="image-annot">
            <AnnotationLayer page={0} size={natural} scale={view.scale} rotation={rotation} marks={a.shownMarks[0]} pen={a.pen} edits={a.edits} selectedId={a.selection?.mark.id ?? null} />
          </div>
        )}
      </div>
      <SaveStatus copy={copy} />
      {exported && <Toast text={exported.text} error={exported.error} />}
      {image && <Tour id="viewer" />}
      {image && a.testMode && !a.marksHidden && <TestToolbar state={a.tools} onChange={a.setTools} steps={a.steps} selection={a.selection} onRecolor={(color) => a.selection && a.edits.update(a.selection.page, a.selection.mark.id, { color })} onSave={() => copy.save()} saving={copy.saving} onClose={() => a.setTestMode(false)} bar={notesBar} />}
      {image && (
        <div className={`viewer-toolbar overlay${idle && !dragging ? ' idle' : ''}`} onPointerEnter={wake} data-tour="viewer-toolbar">
          <TestModeButton on={a.testMode} onChange={a.setTestMode} />
          <NotesEyeButton a={a} />
          <span className="overlay-sep" />
          <button className="overlay-btn" onClick={() => zoomBy(1 / ZOOM_STEP)} disabled={view.scale <= minScale(image, stage) + 0.001} title={tip('zoomOut', 'Zoom out')} aria-label="Zoom out" data-tour="zoom">
            <MinusIcon />
          </button>
          <span className="zoom-percent" aria-live="polite" data-tour="zoom">
            {percent}%
          </span>
          <button className="overlay-btn" onClick={() => zoomBy(ZOOM_STEP)} disabled={view.scale >= MAX_ZOOM - 0.001} title={tip('zoomIn', 'Zoom in')} aria-label="Zoom in" data-tour="zoom">
            <PlusIcon />
          </button>
          <span className="overlay-sep" />
          <button className="overlay-btn overlay-text-btn" onClick={fit} disabled={atFit} title={tip('fit', 'Fit to window')} data-tour="zoom">
            Fit
          </button>
          <button className="overlay-btn overlay-text-btn" onClick={actualSize} disabled={percent === 100} title={tip('actualSize', 'Actual size')} data-tour="zoom">
            100%
          </button>
          {onRotate && (
            <>
              <span className="overlay-sep" />
              <button className="overlay-btn" onClick={turn} title={tip('rotate', 'Turn a quarter to the right (the file stays as it is)')} aria-label="Turn the image" data-tour="rotate">
                <RotateIcon />
              </button>
            </>
          )}
          <button className="overlay-btn" onClick={() => void exportCopy()} disabled={exporting} title="Export a copy with your notes, turned as shown, to Import-export notes (the file stays as it is)" aria-label="Export a copy">
            <ExportIcon />
          </button>
          {resume.done && (
            <>
              <span className="overlay-sep" />
              <button className="overlay-btn overlay-text-btn" onClick={resume.done.onDone} title={resume.done.note}>
                Done
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
