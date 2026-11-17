import { useState } from 'react'
import { chunk, fileName, type ClassSlot, type FolderLayout } from '../../shared/folders'
import { dayLabel } from '../../shared/lessons'
import { Dialog } from '../components/Dialog'

/** Where a dragged file is dropped: before a file of a class, at the end of a class, or as a class of its own at the end. */
type DropAt = { group: number; before?: string } | 'new'

/**
 * The files of a pinned folder, class by class: untick to leave a file out, drag to reorder or to move it to
 * another class, Files per class to regroup, Starts on for the class that gets the first files.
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
  const { groups, leftOut, perClass, start } = layout
  const fromStart = classes.filter((c) => c.date >= start)
  const now = new Date()
  const set = (patch: Partial<FolderLayout>) => setLayout((l) => ({ ...l, ...patch }))
  const withoutEmpty = (next: string[][]) => next.filter((g) => g.length > 0)

  function leaveOut(file: string) {
    set({ groups: withoutEmpty(groups.map((g) => g.filter((f) => f !== file))), leftOut: [...leftOut, file] })
  }

  function bringBack(file: string) {
    const last = groups[groups.length - 1]
    const next = last && last.length < perClass ? [...groups.slice(0, -1), [...last, file]] : [...groups, [file]]
    set({ groups: next, leftOut: leftOut.filter((f) => f !== file) })
  }

  function drop(at: DropAt) {
    const file = dragging
    setDragging(null)
    setOver(null)
    if (!file) return
    let next = groups.map((g) => g.filter((f) => f !== file))
    if (at === 'new') next = [...next, [file]]
    else {
      // The class the file was dropped on keeps its place, even if taking the file out emptied the one before it.
      const target = [...next[at.group]]
      const index = at.before ? target.indexOf(at.before) : -1
      target.splice(index < 0 ? target.length : index, 0, file)
      next[at.group] = target
    }
    set({ groups: withoutEmpty(next), leftOut: leftOut.filter((f) => f !== file) })
  }

  const dropProps = (at: DropAt, key: string) => ({
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setOver(key)
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      drop(at)
    }
  })

  const fileRow = (file: string, group: number | null) => (
    <li
      key={file}
      className={`folder-file${dragging === file ? ' dragging' : ''}${over === `file:${file}` ? ' drop-before' : ''}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        setDragging(file)
      }}
      onDragEnd={() => {
        setDragging(null)
        setOver(null)
      }}
      {...(group !== null ? dropProps({ group, before: file }, `file:${file}`) : {})}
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

  const placed = groups.filter((g) => g.length > 0).length
  return (
    <Dialog title="Files on the blocks" onClose={onClose} className="folder-files-dialog">
      <p className="helper">
        📁 {folder}. Drag a file to change its place or move it to another block; untick it to leave it out. A block with a typed topic, such as a test, gets no files.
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
        <div className="folder-groups">
          {groups.map((group, i) => (
            <section key={i} className={`folder-group${over === `group:${i}` ? ' drop-into' : ''}`} {...dropProps({ group: i }, `group:${i}`)}>
              <h3 className="folder-group-title">
                Block {i + 1} · {fromStart[i] ? dayLabel(fromStart[i].date, now) : 'no block left for it'}
              </h3>
              <ul className="folder-file-list">{group.map((file) => fileRow(file, i))}</ul>
            </section>
          ))}
          {dragging && (
            <div className={`folder-group folder-group-new${over === 'new' ? ' drop-into' : ''}`} {...dropProps('new', 'new')}>
              Drop here for a block of its own
            </div>
          )}
          {groups.length === 0 && <p className="helper">No files go on blocks. Tick some below.</p>}
        </div>
        {leftOut.length > 0 && (
          <section className="folder-group folder-left-out">
            <h3 className="folder-group-title">Left out</h3>
            <ul className="folder-file-list">{leftOut.map((file) => fileRow(file, null))}</ul>
          </section>
        )}
      </div>
      <p className="helper">
        {placed === 0 ? 'Nothing goes on the blocks.' : `${placed === 1 ? '1 block gets' : `${placed} blocks get`} files.`} Files added to the folder later join at the end, {perClass === 1 ? 'one' : perClass} per block.
      </p>
      <div className="dialog-actions">
        <button className="btn" type="button" onClick={onClose}>
          Cancel
        </button>
        <button className="btn btn-primary" type="button" onClick={() => onSave({ ...layout, groups: withoutEmpty(groups) })}>
          Done
        </button>
      </div>
    </Dialog>
  )
}
