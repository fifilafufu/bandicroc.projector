import { useEffect, useRef, useState } from 'react'
import { byFileName, chunk, fileName, type ClassSlot, type FolderLayout } from '../../shared/folders'
import { dayLabel } from '../../shared/lessons'
import { Dialog } from '../components/Dialog'

/**
 * Where a dragged file is dropped: before a file of a block, at the end of a block, as a block of its own at a
 * place in the list (`ownAt`, 0 = before the first block), or into Left out.
 */
type DropAt = { group: number; before?: string } | { ownAt: number } | 'out'

/** How far a drag must move before it counts as one, so a click on a row never moves it. */
const DRAG_START = 4
/** Near the top or bottom of the blocks list by this much, a drag scrolls it. */
const EDGE = 40

/** The file under the pointer since it was pressed; `started` once it has moved far enough to be a drag. */
type Held = { file: string; x: number; y: number; startX: number; startY: number; started: boolean }

/**
 * The files of a pinned folder, block by block: untick to leave a file out, drag to reorder, to move it to
 * another block or to a block of its own, Files per block to regroup, Starts on for the block that gets the first
 * files. The drag follows the pointer by hand (not the browser's drag and drop), so the mouse wheel keeps
 * scrolling while a file is held.
 */
export function FolderFilesDialog({
  folder,
  initial,
  classes,
  onSave,
  onClose
}: {
  folder: string
  initial: FolderLayout
  /** The block's next classes, from today on, cancelled ones and ones with a typed topic left out. */
  classes: ClassSlot[]
  onSave: (layout: FolderLayout) => void
  onClose: () => void
}) {
  const [layout, setLayout] = useState(initial)
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null)
  const list = useRef<HTMLDivElement>(null)
  /** Every drop spot on screen, by its key, filled in while rendering. */
  const spots = useRef(new Map<string, DropAt>())
  spots.current.clear()
  const { groups, leftOut, perClass, start } = layout
  const fromStart = classes.filter((c) => c.date >= start)
  const now = new Date()
  const set = (patch: Partial<FolderLayout>) => setLayout((l) => ({ ...l, ...patch }))
  const withoutEmpty = (next: string[][]) => next.filter((g) => g.length > 0)

  function leaveOut(file: string) {
    set({ groups: withoutEmpty(groups.map((g) => g.filter((f) => f !== file))), leftOut: [...leftOut.filter((f) => f !== file), file] })
  }

  function bringBack(file: string) {
    const last = groups[groups.length - 1]
    const next = last && last.length < perClass ? [...groups.slice(0, -1), [...last, file]] : [...groups, [file]]
    set({ groups: next, leftOut: leftOut.filter((f) => f !== file) })
  }

  /** Back to the folder's own order: every file ticked, by name (2 before 10), Files per block each. */
  const original = chunk([...groups.flat(), ...leftOut].sort(byFileName), perClass)
  const isOriginal = leftOut.length === 0 && JSON.stringify(groups) === JSON.stringify(original)
  const startOver = () => set({ groups: original, leftOut: [] })

  function drop(file: string, at: DropAt) {
    if (at === 'out') return leaveOut(file)
    if ('before' in at && at.before === file) return
    // Indexes still point at the blocks as shown: empty blocks go only at the end.
    const next = groups.map((g) => g.filter((f) => f !== file))
    if ('ownAt' in at) next.splice(at.ownAt, 0, [file])
    else {
      const target = [...next[at.group]]
      const index = at.before ? target.indexOf(at.before) : -1
      target.splice(index < 0 ? target.length : index, 0, file)
      next[at.group] = target
    }
    set({ groups: withoutEmpty(next), leftOut: leftOut.filter((f) => f !== file) })
  }

  /** The drop spot under a point: the innermost element with a drop key. */
  const spotAt = (x: number, y: number): string | null => (document.elementFromPoint(x, y)?.closest('[data-drop]') as HTMLElement | null)?.dataset.drop ?? null

  // While a file is held: follow the pointer, scroll near the edges and with the wheel, drop on release, Esc cancels.
  const held = useRef<Held | null>(null)
  const latest = useRef({ drop, spotAt })
  latest.current = { drop, spotAt }
  useEffect(() => {
    let frame = 0
    const end = () => {
      held.current = null
      cancelAnimationFrame(frame)
      setDragging(null)
      setOver(null)
      setPointer(null)
    }
    const track = () => {
      const h = held.current
      if (!h?.started) return
      setOver(latest.current.spotAt(h.x, h.y))
    }
    const scrollNearEdge = () => {
      const h = held.current
      const box = list.current
      if (!h?.started || !box) return
      const r = box.getBoundingClientRect()
      const step = h.y < r.top + EDGE ? -Math.ceil((r.top + EDGE - h.y) / 4) : h.y > r.bottom - EDGE ? Math.ceil((h.y - (r.bottom - EDGE)) / 4) : 0
      if (step !== 0 && h.x >= r.left && h.x <= r.right) {
        box.scrollTop += step
        track()
      }
      frame = requestAnimationFrame(scrollNearEdge)
    }
    const move = (e: PointerEvent) => {
      const h = held.current
      if (!h) return
      h.x = e.clientX
      h.y = e.clientY
      if (!h.started && Math.hypot(e.clientX - h.startX, e.clientY - h.startY) < DRAG_START) return
      if (!h.started) {
        h.started = true
        setDragging(h.file)
        frame = requestAnimationFrame(scrollNearEdge)
      }
      setPointer({ x: e.clientX, y: e.clientY })
      track()
    }
    const up = () => {
      const h = held.current
      if (h?.started) {
        const key = latest.current.spotAt(h.x, h.y)
        const at = key ? spots.current.get(key) : undefined
        if (at) latest.current.drop(h.file, at)
      }
      end()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && held.current?.started) {
        e.stopPropagation()
        end()
      }
    }
    // The wheel scrolls the list under the held file; what's under the pointer changes with it.
    const scrolled = () => track()
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', end)
    window.addEventListener('keydown', key, true)
    window.addEventListener('scroll', scrolled, true)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', end)
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('scroll', scrolled, true)
      cancelAnimationFrame(frame)
    }
  }, [])

  /** Marks an element as a drop spot. */
  const spot = (key: string, at: DropAt) => {
    spots.current.set(key, at)
    return { 'data-drop': key }
  }

  const fileRow = (file: string, group: number | null) => (
    <li
      key={file}
      className={`folder-file${dragging === file ? ' dragging' : ''}${over === `file:${file}` && dragging !== file ? ' drop-before' : ''}`}
      {...(group !== null ? spot(`file:${file}`, { group, before: file }) : {})}
      onPointerDown={(e) => {
        if (e.button !== 0 || (e.target as Element).closest('input')) return
        e.preventDefault()
        held.current = { file, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, started: false }
      }}
    >
      <span className="folder-file-handle" aria-hidden="true">
        ⋮⋮
      </span>
      <input type="checkbox" checked={group !== null} aria-label={group !== null ? `Leave out ${fileName(file)}` : `Bring back ${fileName(file)}`} onChange={() => (group !== null ? leaveOut(file) : bringBack(file))} />
      <span className="folder-file-name" title={file}>
        {fileName(file)}
      </span>
    </li>
  )

  /** A place between blocks where a dropped file becomes a block of its own; shown only while dragging. */
  const ownSpot = (at: number) =>
    dragging && (
      <div key={`own:${at}`} className={`folder-own-spot${over === `own:${at}` ? ' drop-into' : ''}`} {...spot(`own:${at}`, { ownAt: at })}>
        Its own block here
      </div>
    )

  const placed = groups.filter((g) => g.length > 0).length
  return (
    <Dialog title="Files on the blocks" onClose={onClose} className={`folder-files-dialog${dragging ? ' is-dragging' : ''}`}>
      <p className="helper">
        📁 {folder}. Drag a file to change its place, move it to another block or between two blocks for a block of its own; the mouse wheel scrolls while you drag. Untick a file to leave it out. A block with a typed topic, such as a test, gets no files.
      </p>
      <div className="block-fields">
        <label className="lesson-field lesson-field-title">
          <span className="field-label">Starts on</span>
          <select className="input" value={start} onChange={(e) => set({ start: e.target.value })}>
            {classes.map((c) => (
              <option key={`${c.blockId}:${c.date}`} value={c.date}>
                {dayLabel(c.date, now)}
              </option>
            ))}
          </select>
        </label>
        <label className="lesson-field">
          <span className="field-label">Files per block</span>
          <input
            className="input every-days"
            type="number"
            min={1}
            value={perClass}
            onChange={(e) => {
              const size = Math.max(1, Math.floor(Number(e.target.value)) || 1)
              set({ perClass: size, groups: chunk(groups.flat(), size) })
            }}
          />
        </label>
      </div>
      <div className="folder-panes">
        <div className="folder-groups" ref={list}>
          {groups.map((group, i) => [
            ownSpot(i),
            <section key={i} className={`folder-group${over === `group:${i}` ? ' drop-into' : ''}`} {...spot(`group:${i}`, { group: i })}>
              <h3 className="folder-group-title">
                Block {i + 1} · {fromStart[i] ? dayLabel(fromStart[i].date, now) : 'no block left for it'}
              </h3>
              <ul className="folder-file-list">{group.map((file) => fileRow(file, i))}</ul>
            </section>
          ])}
          {ownSpot(groups.length)}
          {groups.length === 0 && <p className="helper">No files go on blocks. Tick some below.</p>}
        </div>
        {(leftOut.length > 0 || dragging) && (
          <section className={`folder-group folder-left-out${over === 'out' ? ' drop-into' : ''}`} {...spot('out', 'out')}>
            <h3 className="folder-group-title">Left out</h3>
            <ul className="folder-file-list">{leftOut.map((file) => fileRow(file, null))}</ul>
          </section>
        )}
      </div>
      <p className="helper">
        {placed === 0 ? 'Nothing goes on the blocks.' : `${placed === 1 ? '1 block gets' : `${placed} blocks get`} files.`} Files added to the folder later join at the end, {perClass === 1 ? 'one' : perClass} per block.
      </p>
      <div className="dialog-actions">
        <button className="btn" type="button" onClick={startOver} disabled={isOriginal} title="Every file ticked again, in the folder's name order, Files per block on each">
          Start over
        </button>
        <span className="dialog-spacer" />
        <button className="btn" type="button" onClick={onClose}>
          Cancel
        </button>
        <button className="btn btn-primary" type="button" onClick={() => onSave({ ...layout, groups: withoutEmpty(groups) })}>
          Done
        </button>
      </div>
      {dragging && pointer && (
        <div className="folder-drag-ghost" style={{ left: pointer.x + 12, top: pointer.y + 8 }} aria-hidden="true">
          {fileName(dragging)}
        </div>
      )}
    </Dialog>
  )
}
