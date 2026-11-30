import { useLayoutEffect, useRef, useState } from 'react'
import { fileUrl, type Category, type CategoryView, type FileEntry, type FileSort, type FileSortBy, type NotesEntry } from '../../shared/types'
import { matchesSearch, sortFiles } from '../../shared/fileSort'
import { dialogOpen, useWindowKeys } from '../app/keys'
import { useFolderRefresh } from '../app/useFolderRefresh'
import { exportNotes } from '../annotate/exportNotes'
import { BackIcon, ExportIcon, FileIcon, FolderIcon, GridIcon, ImageIcon, ListIcon, SearchIcon, SortIcon, TrashIcon, WordIcon } from '../components/icons'
import { ConfirmDelete } from '../calendar/ConfirmDelete'
import { Toast, useToast } from '../components/Toast'
import { Tour } from '../tour/Tour'
import { errorText } from '../app/errorText'
import { OnPage } from '../components/OnPage'
import { useDismiss } from '../app/useDismiss'

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

const SORT_NAMES: Record<FileSortBy, string> = { name: 'Name', added: 'Date added', modified: 'Date modified', type: 'Type', size: 'Size' }
/** What the order button says for each way round. */
const SORT_WAYS: Record<FileSortBy, [string, string]> = {
  name: ['A to Z', 'Z to A'],
  added: ['Oldest first', 'Newest first'],
  modified: ['Oldest first', 'Newest first'],
  type: ['A to Z', 'Z to A'],
  size: ['Smallest first', 'Biggest first']
}

// The search of the folder last on screen: kept when coming back to it from the viewer, empty in any other folder.
let lastSearch = { folder: '', text: '' }

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

interface EntryProps {
  file: FileEntry
  /** The day it was marked done (the original's entry only). */
  doneOn?: string
  /** Right-click: mark it done or not done. */
  onMenu?: (e: React.MouseEvent) => void
  /** The list shows when files were added instead of last changed. */
  showAdded?: boolean
  /** Show the file's notes version instead of the original. */
  notes?: NotesEntry
  onOpen: () => void
  /** Marks it for the first-use tour. */
  tour?: string
}

/** "✓ done" after a finished file's name; the day it was done on hover. */
function DoneLabel({ day }: { day?: string }) {
  if (!day) return null
  return (
    <span className="done-label" title={`Done on ${dateFormat.format(new Date(`${day}T12:00:00`))}. Right-click to mark it not done.`}>
      ✓ done
    </span>
  )
}

function FileRow({ file, notes, onOpen, tour, showAdded, doneOn, onMenu }: EntryProps) {
  const { modified, size } = notes ?? file
  const added = showAdded && !notes
  return (
    <button className={`file-row${doneOn ? ' is-done' : ''}`} onClick={onOpen} onContextMenu={onMenu} data-tour={tour}>
      <span className={`file-badge ${file.type}`}>{file.type === 'pdf' ? <FileIcon /> : file.type === 'word' ? <WordIcon /> : <ImageIcon />}</span>
      <span className="file-title">
        <span className="file-name">{file.name}</span>
        {notes && <span className="notes-label">{file.type === 'word' ? 'filled in' : 'notes'}</span>}
        <DoneLabel day={doneOn} />
      </span>
      <span className="file-meta" title={added ? 'Date added' : 'Date modified'}>
        {dateFormat.format(added ? file.added : modified)}
      </span>
      <span className="file-meta file-size">{formatSize(size)}</span>
    </button>
  )
}

function FileCard({ file, notes, onOpen, tour, doneOn, onMenu }: EntryProps) {
  // The date keeps the picture of an export fresh after it's made again.
  const src = notes?.exported ? `${fileUrl(notes.path)}?v=${notes.modified}` : fileUrl(file.path)
  return (
    <button className={`file-card${doneOn ? ' is-done' : ''}`} onClick={onOpen} onContextMenu={onMenu} data-tour={tour}>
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
        <DoneLabel day={doneOn} />
      </span>
    </button>
  )
}

/** Right-click on a file: mark it done, or not done any more. A popover like the calendar's right-click menus. */
function DoneMenu({ at, done, onToggle, onClose }: { at: { left: number; top: number } | null; done: boolean; onToggle: () => void; onClose: () => void }) {
  const menu = useRef<HTMLDivElement>(null)
  useDismiss(at !== null, [menu], onClose)
  if (!at) return null
  return (
    <OnPage>
      <div ref={menu} className="late-menu" role="menu" aria-label="File" style={at}>
        <button
          type="button"
          role="menuitem"
          autoFocus
          onClick={() => {
            onToggle()
            onClose()
          }}
        >
          <span className="menu-check" aria-hidden="true">
            {done ? '' : '✓'}
          </span>
          {done ? 'Mark as not done' : 'Mark as done'}
        </button>
      </div>
    </OnPage>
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
  sort,
  onSortChange,
  onOpenFile,
  scrollRef,
  initialScroll,
  onCategoryGone,
  onBack,
  onHome,
  filesOnly,
  doneFiles,
  onFileDone
}: {
  /** Files marked done, by path in lower case: the day. */
  doneFiles: Record<string, string>
  /** Marks a file done or not done (right-click). */
  onFileDone: (path: string, done: boolean) => void
  /** The loose-files tile of a main folder: its subfolders are tiles on Home already, so only its files show. */
  filesOnly?: boolean
  category: Category
  /** The folder on screen: the category itself or a folder somewhere inside it. */
  folder: string
  /** Goes into a folder inside the category, or back up to one on the path. */
  onOpenFolder: (path: string) => void
  view: CategoryView
  onViewChange: (view: CategoryView) => void
  sort: FileSort
  onSortChange: (sort: FileSort) => void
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
  const [toast, setToast] = useToast<{ text: string; error: boolean }>()
  // The worksheet whose filled-in copy is about to be deleted (asks first).
  const [deleting, setDeleting] = useState<FileEntry | null>(null)
  // The right-click menu on a file: which file, and where it opens.
  const [doneMenu, setDoneMenu] = useState<{ path: string; at: { left: number; top: number } } | null>(null)
  const [search, setSearch] = useState(() => (lastSearch.folder === folder ? lastSearch.text : ''))
  const searchRef = useRef<HTMLInputElement>(null)
  lastSearch = { folder, text: search }

  // Ctrl+F, as in Explorer, goes to the search box.
  useWindowKeys((e) => {
    if (e.ctrlKey && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f' && !dialogOpen()) {
      e.preventDefault()
      searchRef.current?.focus()
      searchRef.current?.select()
    }
  })

  // Esc in the search box empties it first, then leaves the box; only the next Esc goes back.
  function onSearchKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Escape') return
    e.nativeEvent.stopPropagation()
    if (search) setSearch('')
    else e.currentTarget.blur()
  }

  async function onDelete(file: FileEntry) {
    setDeleting(null)
    try {
      await window.api.deleteWorksheet(file.path)
      setToast({ text: 'Your filled-in copy is in the Recycle Bin. The worksheet is blank again.', error: false })
      await load()
    } catch (e) {
      const message = errorText(e)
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
      const message = errorText(e)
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
  const allFolders = filesOnly ? [] : level.folders
  const searching = search.trim() !== ''
  const folders = allFolders.filter((f) => matchesSearch(f.name, search))
  const files = sortFiles(
    level.files.filter((f) => matchesSearch(f.name, search)),
    sort
  )
  const total = allFolders.length + level.files.length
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
        {total > 0 && (
          <label className="search-box" title="Search this folder (Ctrl+F)">
            <SearchIcon />
            <input
              ref={searchRef}
              className="search-input"
              type="search"
              placeholder="Search this folder"
              aria-label="Search this folder"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={onSearchKey}
              spellCheck={false}
            />
          </label>
        )}
      </nav>

      {total === 0 && (
        <section className="card">
          <p className="helper">No PDF, PNG, JPG or Word files in this folder yet. Add files to it in Explorer and they will show up here.</p>
        </section>
      )}

      {total > 0 && folders.length === 0 && files.length === 0 && (
        <section className="card">
          <p className="helper">Nothing in this folder has “{search.trim()}” in its name.</p>
        </section>
      )}

      {folders.length > 0 && (
        <section className="card file-section">
          <div className="section-head">
            <h3 className="section-title">
              Folders <span className="section-count">{searching ? `${folders.length} of ${allFolders.length}` : folders.length}</span>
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
              Files <span className="section-count">{searching ? `${files.length} of ${level.files.length}` : files.length}</span>
            </h3>
            <div className="file-tools">
            <label className="sort-box">
              <span className="sort-label">Sort by</span>
              <select
                className="input sort-select"
                value={sort.by}
                // Dates start newest first, as in Explorer; the rest A to Z or smallest first.
                onChange={(e) => onSortChange({ by: e.target.value as FileSortBy, desc: e.target.value === 'added' || e.target.value === 'modified' })}
              >
                {(Object.keys(SORT_NAMES) as FileSortBy[]).map((by) => (
                  <option key={by} value={by}>
                    {SORT_NAMES[by]}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="btn btn-small sort-way"
              onClick={() => onSortChange({ ...sort, desc: !sort.desc })}
              title={`Click for ${SORT_WAYS[sort.by][sort.desc ? 0 : 1].toLowerCase()}`}
            >
              <SortIcon desc={sort.desc} />
              {SORT_WAYS[sort.by][sort.desc ? 1 : 0]}
            </button>
            <div className="segmented" role="group" aria-label="View" data-tour="file-view">
              <button className={view === 'list' ? 'active' : ''} aria-pressed={view === 'list'} onClick={() => onViewChange('list')} title="List">
                <ListIcon /> List
              </button>
              <button className={view === 'grid' ? 'active' : ''} aria-pressed={view === 'grid'} onClick={() => onViewChange('grid')} title="Grid">
                <GridIcon /> Grid
              </button>
            </div>
            </div>
          </div>
          <div className={view === 'list' ? 'file-list' : 'file-grid'}>
            {files.map((f) => {
              const Entry = view === 'list' ? FileRow : FileCard
              const doneOn = doneFiles[f.path.toLowerCase()]
              const onMenu = (e: React.MouseEvent) => {
                e.preventDefault()
                setDoneMenu({ path: f.path, at: { left: Math.min(e.clientX, window.innerWidth - 228), top: Math.min(e.clientY, window.innerHeight - 80) } })
              }
              const original = <Entry key={f.path} file={f} showAdded={sort.by === 'added'} onOpen={() => onOpenFile(f, false)} tour={f.path === firstFile ? 'first-file' : undefined} doneOn={doneOn} onMenu={onMenu} />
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
      <DoneMenu at={doneMenu?.at ?? null} done={!!doneMenu && !!doneFiles[doneMenu.path.toLowerCase()]} onToggle={() => doneMenu && onFileDone(doneMenu.path, !doneFiles[doneMenu.path.toLowerCase()])} onClose={() => setDoneMenu(null)} />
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
