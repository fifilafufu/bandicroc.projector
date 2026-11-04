import { useEffect, useLayoutEffect, useState } from 'react'
import { fileUrl, type Category, type CategoryView, type FileEntry, type FileSection, type NotesEntry } from '../../shared/types'
import { useFolderRefresh } from '../app/useFolderRefresh'
import { exportNotes } from '../annotate/exportNotes'
import { ExportIcon, FileIcon, GridIcon, ImageIcon, ListIcon } from '../components/icons'
import { Toast } from '../components/Toast'

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

interface EntryProps {
  file: FileEntry
  /** Show the file's notes version instead of the original. */
  notes?: NotesEntry
  onOpen: () => void
}

function FileRow({ file, notes, onOpen }: EntryProps) {
  const { modified, size } = notes ?? file
  return (
    <button className="file-row" onClick={onOpen}>
      <span className={`file-badge ${file.type}`}>{file.type === 'pdf' ? <FileIcon /> : <ImageIcon />}</span>
      <span className="file-title">
        <span className="file-name">{file.name}</span>
        {notes && <span className="notes-label">notes</span>}
      </span>
      <span className="file-meta">{dateFormat.format(modified)}</span>
      <span className="file-meta file-size">{formatSize(size)}</span>
    </button>
  )
}

function FileCard({ file, notes, onOpen }: EntryProps) {
  // The date keeps the picture of an export fresh after it's made again.
  const src = notes?.exported ? `${fileUrl(notes.path)}?v=${notes.modified}` : fileUrl(file.path)
  return (
    <button className="file-card" onClick={onOpen}>
      <span className="file-thumb">
        {file.type === 'image' ? (
          <img src={src} alt="" loading="lazy" draggable={false} />
        ) : (
          <span className="file-badge pdf big">
            <FileIcon />
            PDF
          </span>
        )}
      </span>
      <span className="file-title">
        <span className="file-name">{file.name}</span>
        {notes && <span className="notes-label">notes</span>}
      </span>
    </button>
  )
}

/** Far right of a notes pair: merges the notes with the file into a PDF/PNG/JPG in "My notes". */
function ExportButton({ file, busy, onExport }: { file: FileEntry; busy: boolean; onExport: () => void }) {
  const kind = file.name.split('.').pop()!.toUpperCase()
  const label = busy ? 'Exporting…' : `Export ${kind} as notes${file.notes?.exported ? ' (replaces the earlier export)' : ''}`
  return (
    <button className="export-btn" onClick={onExport} disabled={busy} title={label} aria-label={label}>
      <ExportIcon />
    </button>
  )
}

export function CategoryScreen({
  category,
  view,
  onViewChange,
  onOpenFile,
  scrollRef,
  initialScroll,
  onCategoryGone
}: {
  category: Category
  view: CategoryView
  onViewChange: (view: CategoryView) => void
  /** `notes`: open the file's notes version instead of the original. */
  onOpenFile: (file: FileEntry, notes: boolean) => void
  scrollRef: React.RefObject<HTMLElement | null>
  initialScroll: number
  onCategoryGone: () => void
}) {
  const [sections, setSections] = useState<FileSection[] | null>(null)
  const [exporting, setExporting] = useState<string | null>(null)
  const [toast, setToast] = useState<{ text: string; error: boolean } | null>(null)

  // The category folder itself may have been renamed or deleted; go back Home in that case.
  const load = () => window.api.listCategoryFiles(category.path).then(setSections, onCategoryGone)
  useFolderRefresh(load, [category.path, onCategoryGone])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(timer)
  }, [toast])

  async function onExport(file: FileEntry) {
    setExporting(file.path)
    try {
      setToast({ text: `Exported to ${await exportNotes(file)}`, error: false })
      await load()
    } catch (e) {
      // Electron prefixes IPC errors with where they came from; keep only the message.
      const message = String((e as Error).message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
      setToast({ text: `Couldn’t export: ${/EBUSY|EPERM/.test(message) ? 'the exported file is open in another program. Close it and try again.' : message}`, error: true })
    } finally {
      setExporting(null)
    }
  }

  // Coming back from the viewer: return to where you were in the list.
  useLayoutEffect(() => {
    if (sections && scrollRef.current) scrollRef.current.scrollTop = initialScroll
    // Only once, when the files first arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections !== null])

  if (!sections) return null

  return (
    <>
      <div className="screen-head">
        <h2 className="screen-heading">{category.name}</h2>
        <div className="segmented" role="group" aria-label="View">
          <button className={view === 'list' ? 'active' : ''} aria-pressed={view === 'list'} onClick={() => onViewChange('list')} title="List">
            <ListIcon /> List
          </button>
          <button className={view === 'grid' ? 'active' : ''} aria-pressed={view === 'grid'} onClick={() => onViewChange('grid')} title="Grid">
            <GridIcon /> Grid
          </button>
        </div>
      </div>

      {sections.length === 0 && (
        <section className="card">
          <p className="helper">No PDF, PNG or JPG files in this category yet. Add files to the folder in Explorer and they will show up here.</p>
        </section>
      )}

      {sections.map((section) => (
        <section key={section.title} className="file-section">
          {section.title && <h3 className="section-title">{section.title}</h3>}
          <div className={view === 'list' ? 'file-list' : 'file-grid'}>
            {section.files.map((f) => {
              const Entry = view === 'list' ? FileRow : FileCard
              const original = <Entry key={f.path} file={f} onOpen={() => onOpenFile(f, false)} />
              if (!f.notes) return original
              return (
                <div key={f.path} className="file-pair">
                  {original}
                  <Entry file={f} notes={f.notes} onOpen={() => onOpenFile(f, true)} />
                  <ExportButton file={f} busy={exporting === f.path} onExport={() => onExport(f)} />
                </div>
              )
            })}
          </div>
        </section>
      ))}
      {toast && <Toast text={toast.text} error={toast.error} />}
    </>
  )
}
