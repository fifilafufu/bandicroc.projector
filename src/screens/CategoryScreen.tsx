import { useEffect, useLayoutEffect, useState } from 'react'
import { fileUrl, type Category, type CategoryView, type FileEntry, type NotesEntry } from '../../shared/types'
import { useFolderRefresh } from '../app/useFolderRefresh'
import { exportNotes } from '../annotate/exportNotes'
import { BackIcon, ExportIcon, FileIcon, FolderIcon, GridIcon, ImageIcon, ListIcon, TrashIcon, WordIcon } from '../components/icons'
import { ConfirmDelete } from '../calendar/ConfirmDelete'
import { Toast } from '../components/Toast'
import { Tour } from '../tour/Tour'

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
  /** Marks it for the first-use tour. */
  tour?: string
}

function FileRow({ file, notes, onOpen, tour }: EntryProps) {
  const { modified, size } = notes ?? file
  return (
    <button className="file-row" onClick={onOpen} data-tour={tour}>
      <span className={`file-badge ${file.type}`}>{file.type === 'pdf' ? <FileIcon /> : file.type === 'word' ? <WordIcon /> : <ImageIcon />}</span>
      <span className="file-title">
        <span className="file-name">{file.name}</span>
        {notes && <span className="notes-label">{file.type === 'word' ? 'filled in' : 'notes'}</span>}
      </span>
      <span className="file-meta">{dateFormat.format(modified)}</span>
      <span className="file-meta file-size">{formatSize(size)}</span>
    </button>
  )
}

function FileCard({ file, notes, onOpen, tour }: EntryProps) {
  // The date keeps the picture of an export fresh after it's made again.
  const src = notes?.exported ? `${fileUrl(notes.path)}?v=${notes.modified}` : fileUrl(file.path)
  return (
    <button className="file-card" onClick={onOpen} data-tour={tour}>
      <span className="file-thumb">
        {file.type === 'image' ? (
          <img src={src} alt="" loading="lazy" draggable={false} />
        ) : (
          <span className={`file-badge ${file.type} big`}>
            {file.type === 'word' ? <WordIcon /> : <FileIcon />}
            {file.type === 'word' ? 'WORD' : 'PDF'}
          </span>
        )}
      </span>
      <span className="file-title">
        <span className="file-name">{file.name}</span>
        {notes && <span className="notes-label">{file.type === 'word' ? 'filled in' : 'notes'}</span>}
      </span>
    </button>
  )
}

/** Far right of a notes pair: merges the notes with the file into a PDF/PNG/JPG in "Import-export notes". */
function ExportButton({ file, busy, onExport, tour }: { file: FileEntry; busy: boolean; onExport: () => void; tour?: string }) {
  const kind = file.name.split('.').pop()!.toUpperCase()
  const label = busy
    ? 'Exporting…'
    : file.type === 'word'
      ? 'Save a copy of your filled-in worksheet where you pick, to send it on'
      : `Export ${kind} as notes${file.notes?.exported ? ' (replaces the earlier export)' : ''}`
  return (
    <button className="export-btn" onClick={onExport} disabled={busy} title={label} aria-label={label} data-tour={tour}>
      <ExportIcon />
    </button>
  )
}

export function CategoryScreen({
  category,
  folder,
  onOpenFolder,
  view,
  onViewChange,
  onOpenFile,
  scrollRef,
  initialScroll,
  onCategoryGone,
  onBack,
  onHome
}: {
  category: Category
  /** The folder on screen: the category itself or a folder somewhere inside it. */
  folder: string
  /** Goes into a folder inside the category, or back up to one on the path. */
  onOpenFolder: (path: string) => void
  view: CategoryView
  onViewChange: (view: CategoryView) => void
  /** `notes`: open the file's notes version instead of the original. */
  onOpenFile: (file: FileEntry, notes: boolean) => void
  scrollRef: React.RefObject<HTMLElement | null>
  initialScroll: number
  onCategoryGone: () => void
  /** One level up: the folder above, or Home from the category itself (same as Esc). */
  onBack: () => void
  onHome: () => void
}) {
  const [level, setLevel] = useState<{ folders: Category[]; files: FileEntry[] } | null>(null)
  const [exporting, setExporting] = useState<string | null>(null)
  const [toast, setToast] = useState<{ text: string; error: boolean } | null>(null)
  // The worksheet whose filled-in copy is about to be deleted (asks first).
  const [deleting, setDeleting] = useState<FileEntry | null>(null)

  async function onDelete(file: FileEntry) {
    setDeleting(null)
    try {
      await window.api.deleteWorksheet(file.path)
      setToast({ text: 'Your filled-in copy is in the Recycle Bin. The worksheet is blank again.', error: false })
      await load()
    } catch (e) {
      const message = String((e as Error).message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
      setToast({ text: `Couldn’t delete: ${/EBUSY|EPERM/.test(message) ? 'the file is open in another program. Close it and try again.' : message}`, error: true })
    }
  }

  // The category folder itself may have been renamed or deleted: back Home then. A folder inside it: back to the category.
  const load = () =>
    window.api.listFolder(folder).then(setLevel, () => {
      if (folder === category.path) onCategoryGone()
      else onOpenFolder(category.path)
    })
  useFolderRefresh(load, [folder, category.path, onCategoryGone])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(timer)
  }, [toast])

  async function onExport(file: FileEntry) {
    setExporting(file.path)
    try {
      if (file.type === 'word') {
        // A filled-in worksheet is a Word file already: a copy goes where I pick, to send it on.
        const saved = await window.api.exportWorksheet(file.path)
        if (saved) setToast({ text: `Saved a copy to ${saved}`, error: false })
        return
      }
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
    if (level && scrollRef.current) scrollRef.current.scrollTop = initialScroll
    // Only once, when the files first arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level !== null])

  if (!level) return null
  const { folders, files } = level
  // The first file, and the first one with notes, are what the tour points at.
  const firstFile = files[0]?.path
  const firstNotes = files.find((f) => f.notes)?.path
  // The path bar: the category, then each folder down to the one on screen.
  const inside = folder.length > category.path.length ? folder.slice(category.path.length + 1).split(/[\\/]/) : []
  const steps = [{ name: category.name, path: category.path }, ...inside.map((name, i) => ({ name, path: `${category.path}\\${inside.slice(0, i + 1).join('\\')}` }))]

  return (
    <>
      <h2 className="screen-heading">{steps[steps.length - 1].name}</h2>

      <nav className="nav-strip" aria-label="Where you are">
        <button className="btn btn-ghost back-btn" onClick={onBack} title="Back (Esc)" data-tour="back">
          <BackIcon />
          <span className="back-label">Back</span>
        </button>
        <ol className="path-bar">
          <li className="path-step">
            <button className="path-link" onClick={onHome}>
              Home
            </button>
          </li>
          {steps.map((step, i) => (
            <li key={step.path} className="path-step">
              <span className="path-sep" aria-hidden="true">
                ›
              </span>
              {i === steps.length - 1 ? (
                <span className="path-current" aria-current="location">
                  {step.name}
                </span>
              ) : (
                <button className="path-link" onClick={() => onOpenFolder(step.path)}>
                  {step.name}
                </button>
              )}
            </li>
          ))}
        </ol>
      </nav>

      {folders.length === 0 && files.length === 0 && (
        <section className="card">
          <p className="helper">No PDF, PNG, JPG or Word files in this folder yet. Add files to it in Explorer and they will show up here.</p>
        </section>
      )}

      {folders.length > 0 && (
        <section className="card file-section">
          <div className="section-head">
            <h3 className="section-title">
              Folders <span className="section-count">{folders.length}</span>
            </h3>
          </div>
        <div className="tile-grid folder-tiles">
          {folders.map((f, i) => (
            <button key={f.path} className="card card-clickable tile tile-folder" onClick={() => onOpenFolder(f.path)} data-tour={i === 0 ? 'first-folder' : undefined}>
              <h3 className="tile-name">
                <FolderIcon /> {f.name}
              </h3>
              <div className="tile-count">
                <span className="tile-number">{f.fileCount}</span>
                <span className="pill-label">{f.fileCount === 1 ? 'file' : 'files'}</span>
              </div>
            </button>
          ))}
        </div>
        </section>
      )}

      {files.length > 0 && (
        <section className="card file-section">
          <div className="section-head">
            <h3 className="section-title">
              Files <span className="section-count">{files.length}</span>
            </h3>
            <div className="segmented" role="group" aria-label="View" data-tour="file-view">
              <button className={view === 'list' ? 'active' : ''} aria-pressed={view === 'list'} onClick={() => onViewChange('list')} title="List">
                <ListIcon /> List
              </button>
              <button className={view === 'grid' ? 'active' : ''} aria-pressed={view === 'grid'} onClick={() => onViewChange('grid')} title="Grid">
                <GridIcon /> Grid
              </button>
            </div>
          </div>
          <div className={view === 'list' ? 'file-list' : 'file-grid'}>
            {files.map((f) => {
              const Entry = view === 'list' ? FileRow : FileCard
              const original = <Entry key={f.path} file={f} onOpen={() => onOpenFile(f, false)} tour={f.path === firstFile ? 'first-file' : undefined} />
              if (!f.notes) return original
              return (
                <div key={f.path} className={f.type === 'word' ? 'file-pair with-delete' : 'file-pair'}>
                  {original}
                  <Entry file={f} notes={f.notes} onOpen={() => onOpenFile(f, true)} tour={f.path === firstNotes ? 'notes-entry' : undefined} />
                  <ExportButton file={f} busy={exporting === f.path} onExport={() => onExport(f)} tour={f.path === firstNotes ? 'export' : undefined} />
                  {f.type === 'word' && (
                    <button className="export-btn delete-btn" onClick={() => setDeleting(f)} title="Delete your filled-in copy and start blank" aria-label="Delete your filled-in copy and start blank">
                      <TrashIcon />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}
      {deleting && (
        <ConfirmDelete
          title="Delete your filled-in copy?"
          text={`Your answers, highlights and colours on “${deleting.name}” go to the Recycle Bin, and the worksheet opens blank again. The teacher’s original stays as it is.`}
          onClose={() => setDeleting(null)}
          onDelete={() => void onDelete(deleting)}
        />
      )}
      {toast && <Toast text={toast.text} error={toast.error} />}
      <Tour id="category" />
    </>
  )
}
