import { useEffect, useState } from 'react'
import { emptySheet, writeSheet, type PartWord } from '../../shared/answerSheet'
import type { Category, FileEntry } from '../../shared/types'
import { errorText } from '../app/errorText'
import { useFolderRefresh } from '../app/useFolderRefresh'
import { CalendarButton } from '../components/CalendarButton'
import { Dialog } from '../components/Dialog'
import { HiddenPath } from '../components/HiddenPath'
import { EyeIcon, EyeOffIcon, PencilIcon } from '../components/icons'
import { Tour } from '../tour/Tour'

/** A category name hidden with its eye. */
export const HIDDEN_NAME = '••••••'

/** What the app shows for a category folder: dots when hidden, else the name set in the app, else its real name. */
export function categoryLabel(category: { name: string; path: string }, folderNames: Record<string, string>, hiddenNames: string[]): string {
  if (hiddenNames.includes(category.path)) return HIDDEN_NAME
  return folderNames[category.path] || category.name
}

export function Home({
  mainFolders,
  folderNames,
  mainFolderNames,
  onRenameMainFolder,
  hiddenNames,
  onAddFolder,
  onChangeFolder,
  onRemoveFolder,
  onRename,
  onToggleHidden,
  onOpenCategory,
  onOpenCalendar,
  onOpenAnswerSheet,
  answerWord,
  goalPill
}: {
  mainFolders: string[]
  folderNames: Record<string, string>
  /** The heading of each main folder's card, by its path. */
  mainFolderNames: Record<string, string>
  /** An empty name brings back the folder's own. */
  onRenameMainFolder: (path: string, name: string) => void
  hiddenNames: string[]
  /** Adds a main folder (picked when no path is given). Resolves to a message when it can't be added. */
  onAddFolder: (path?: string) => Promise<string | null>
  onChangeFolder: (index: number) => void
  onRemoveFolder: (index: number) => void
  /** An empty name brings back the real one. */
  onRename: (path: string, name: string) => void
  onToggleHidden: (path: string) => void
  onOpenCategory: (category: Category) => void
  onOpenCalendar: () => void
  /** Opens an answer sheet in a tab. */
  onOpenAnswerSheet: (file: FileEntry) => void
  /** The word a new answer sheet's headings start with. */
  answerWord: PartWord
  /** The days left to the nearest goal, shown on the Calendar tile. */
  goalPill?: React.ReactNode
}) {
  const [message, setMessage] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [renaming, setRenaming] = useState<Category | null>(null)

  async function add(path?: string) {
    setMessage(await onAddFolder(path))
  }

  return (
    <div
      className="home"
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        const files = [...e.dataTransfer.files]
        if (files.length !== 1) return setMessage('Drop one folder at a time.')
        void add(window.api.pathForDropped(files[0]))
      }}
    >
      <CalendarButton onClick={onOpenCalendar} pill={goalPill} />
      <Tour id="home" />
      {mainFolders.map((folder, index) => (
        <FolderSection
          key={folder}
          folder={folder}
          first={index === 0}
          folderNames={folderNames}
          title={mainFolderNames[folder] || folderName(folder)}
          onRetitle={(name) => onRenameMainFolder(folder, name === folderName(folder) ? '' : name)}
          hiddenNames={hiddenNames}
          onChange={() => onChangeFolder(index)}
          onRemove={() => onRemoveFolder(index)}
          onRename={setRenaming}
          onToggleHidden={onToggleHidden}
          onOpenCategory={onOpenCategory}
        />
      ))}
      <AnswerSheets onOpen={onOpenAnswerSheet} word={answerWord} />
      <div className="folder-add">
        <button className="btn btn-small" onClick={() => void add()}>
          Add a folder…
        </button>
        <span className="helper">{message ?? 'Or drag one here from Explorer. Its subfolders show as tiles of their own, and files right in it as one tile.'}</span>
      </div>
      {renaming && (
        <RenameDialog
          shown={folderNames[renaming.path] ?? ''}
          realName={renaming.name}
          onClose={() => setRenaming(null)}
          onSave={(name) => {
            // The real name typed back in is the same as no name of its own.
            onRename(renaming.path, name === renaming.name ? '' : name)
            setRenaming(null)
          }}
        />
      )}
      {dragOver && (
        <div className="drop-overlay">
          <div className="drop-overlay-box">Drop the folder to add it</div>
        </div>
      )}
    </div>
  )
}

/** A folder's own name, the last part of its path. */
const folderName = (folder: string): string => folder.replace(/[\\/]+$/, '').split(/[\\/]/).pop()!

/** One main folder: its bar and the tiles of its subfolders. */
function FolderSection({
  folder,
  first,
  folderNames,
  title,
  onRetitle,
  hiddenNames,
  onChange,
  onRemove,
  onRename,
  onToggleHidden,
  onOpenCategory
}: {
  folder: string
  /** The first section carries the tour's marks. */
  first: boolean
  folderNames: Record<string, string>
  /** The card's heading: the name set in the app, else the folder's own. */
  title: string
  /** Saves the heading; empty brings back the folder's own name. */
  onRetitle: (name: string) => void
  hiddenNames: string[]
  onChange: () => void
  onRemove: () => void
  onRename: (category: Category) => void
  onToggleHidden: (path: string) => void
  onOpenCategory: (category: Category) => void
}) {
  const [categories, setCategories] = useState<Category[] | null>(null)
  const [missing, setMissing] = useState(false)
  const [editing, setEditing] = useState(false)
  const [emptyOpen, setEmptyOpen] = useState(false)
  // The heading being typed (pencil in Edit); null when not renaming.
  const [draft, setDraft] = useState<string | null>(null)

  function saveTitle() {
    if (draft !== null && draft.trim() !== title) onRetitle(draft.trim())
    setDraft(null)
  }

  // Its subfolders are tiles; files lying right in it get one tile of their own, named after the main folder.
  useFolderRefresh(() => {
    window.api.listFolder(folder).then(
      ({ folders, files }) => {
        const loose: Category[] = files.length > 0 ? [{ name: folderName(folder), path: folder, fileCount: files.length }] : []
        setCategories([...loose, ...folders])
        setMissing(false)
      },
      () => setMissing(true)
    )
  }, [folder])

  const filled = categories?.filter((c) => c.fileCount > 0) ?? []
  const empty = categories?.filter((c) => c.fileCount === 0) ?? []

  function tile(c: Category, tourMark: boolean) {
    const hidden = hiddenNames.includes(c.path)
    const label = categoryLabel(c, folderNames, hiddenNames)
    return (
      <div key={c.path} className={`tile-wrap${editing ? ' editing' : ''}`} data-tour={tourMark ? 'first-tile' : undefined}>
        <button className="card card-clickable tile" onClick={() => onOpenCategory(c)} aria-label={hidden ? 'Hidden folder' : undefined}>
          <span className="tile-name" title={hidden ? undefined : label}>
            {label}
          </span>
          <span className="tile-count">
            <span className="tile-number">{c.fileCount}</span>
            <span className="pill-label">{c.fileCount === 1 ? 'file' : 'files'}</span>
          </span>
        </button>
        {editing && (
          <span className="tile-tools">
            <button className="icon-btn icon-btn-small" onClick={() => onRename(c)} title="Rename in the app" aria-label={`Rename ${hidden ? 'this folder' : label} in the app`}>
              <PencilIcon />
            </button>
            <button className="icon-btn icon-btn-small" onClick={() => onToggleHidden(c.path)} title={hidden ? 'Show the name' : 'Hide the name'} aria-label={hidden ? 'Show the name' : `Hide the name ${label}`} aria-pressed={hidden}>
              {hidden ? <EyeIcon /> : <EyeOffIcon />}
            </button>
          </span>
        )}
      </div>
    )
  }

  return (
    <section className="card folder-section">
      <div className="folder-bar" data-tour={first ? 'main-folder' : undefined}>
        <div className="folder-head">
          {draft !== null ? (
            <form
              className="folder-title-form"
              onSubmit={(e) => {
                e.preventDefault()
                saveTitle()
              }}
            >
              <input
                className="input folder-title-input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={saveTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation()
                    setDraft(null)
                  }
                }}
                placeholder={folderName(folder)}
                aria-label="Name of this folder in the app"
                maxLength={200}
                autoFocus
                onFocus={(e) => e.currentTarget.select()}
              />
            </form>
          ) : (
            <span className="folder-title">
              <h2 title={title}>{title}</h2>
              {editing && (
                <button className="icon-btn icon-btn-small" onClick={() => setDraft(title)} title="Rename in the app" aria-label={`Rename ${title} in the app`}>
                  <PencilIcon />
                </button>
              )}
            </span>
          )}
          {editing && (
            <span className="helper">
              Folder: <HiddenPath path={folder} />
            </span>
          )}
        </div>
        <span className="folder-bar-actions">
          {editing && (
            <>
              <button className="btn btn-small" onClick={onChange}>
                Change…
              </button>
              <button className="btn btn-small btn-ghost" onClick={onRemove} title="Takes it off Home. Nothing on disk changes.">
                Remove
              </button>
            </>
          )}
          <button
            className={`btn btn-small${editing ? ' btn-primary' : ''}`}
            // Done editing also saves a name being typed (mousedown keeps the box's blur from saving it first).
            onMouseDown={(e) => draft !== null && e.preventDefault()}
            onClick={() => (saveTitle(), setEditing(!editing))}
            data-tour={first ? 'folder-edit' : undefined}
          >
            {editing ? 'Done editing' : 'Edit'}
          </button>
        </span>
      </div>
      {missing ? (
        <p className="notice">Folder not found. It may have been moved or renamed: pick it again with Edit → Change…, or Remove it.</p>
      ) : categories && categories.length === 0 ? (
        <p className="helper">No PDF, PNG, JPG or Word files in this folder yet, and no subfolders. Add files or a folder for each subject in Explorer, and they will show up here.</p>
      ) : (
        <>
          {filled.length > 0 && <div className="tile-grid">{filled.map((c, i) => tile(c, first && i === 0))}</div>}
          {empty.length > 0 && (
            <div className={`empty-group${emptyOpen ? ' open' : ''}`}>
              <button type="button" className="empty-group-head" aria-expanded={emptyOpen} onClick={() => setEmptyOpen(!emptyOpen)}>
                <svg className="dialog-section-chevron" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="empty-group-title">Empty</span>
                <span className="section-count">{empty.length}</span>
                <span className="empty-group-hint">no files yet</span>
              </button>
              {emptyOpen && <div className="tile-grid">{empty.map((c, i) => tile(c, first && filled.length === 0 && i === 0))}</div>}
            </div>
          )}
        </>
      )}
    </section>
  )
}

/** Sets the name a category shows in the app. The real folder keeps its name. */
function RenameDialog({ shown, realName, onClose, onSave }: { shown: string; realName: string; onClose: () => void; onSave: (name: string) => void }) {
  // Starts with the name the tile shows now, so it can be changed a little instead of typed again.
  const [name, setName] = useState(shown || realName)
  return (
    <Dialog title="Name in the app" onClose={onClose}>
      <form
        className="lesson-edit"
        onSubmit={(e) => {
          e.preventDefault()
          onSave(name.trim())
        }}
      >
        <label className="lesson-field">
          <span className="field-label">Shown as</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)} placeholder={realName} maxLength={200} autoFocus />
        </label>
        <p className="helper">
          Real name: <strong className="rename-real">{realName}</strong>
          <br />
          Only the app shows this name; the folder on disk keeps its own. Leave it empty to show the real name again.
        </p>
        <div className="dialog-actions">
          {shown && (
            <button className="btn dialog-action-left" type="button" onClick={() => onSave('')}>
              Use the real name
            </button>
          )}
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" type="submit">
            Save
          </button>
        </div>
      </form>
    </Dialog>
  )
}

/** "Answers.docx" as the tile shows it. */
const sheetName = (file: FileEntry): string => file.name.replace(/\.docx$/i, '')

/**
 * The answer sheets: Word files the app makes in the app folder, each typed in as numbered questions and answers.
 * New answer sheet makes one and opens it; Edit shows a pencil to rename each.
 */
function AnswerSheets({ onOpen, word }: { onOpen: (file: FileEntry) => void; word: PartWord }) {
  const [sheets, setSheets] = useState<FileEntry[] | null>(null)
  const [editing, setEditing] = useState(false)
  const [renaming, setRenaming] = useState<FileEntry | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const load = () => void window.api.answerSheets().then(setSheets, () => setSheets([]))
  // Read again when the window comes back, as a sheet may have been renamed or deleted in Explorer.
  useEffect(() => {
    load()
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [])

  async function create() {
    setMessage(null)
    try {
      const file = await window.api.newAnswerSheet(await writeSheet(emptySheet(word)))
      load()
      onOpen(file)
    } catch (error) {
      setMessage(`Couldn’t make it: ${errorText(error)}`)
    }
  }

  return (
    <section className="card folder-section answer-sheets" data-tour="answer-sheets">
      <div className="folder-bar">
        <h2>Answer sheets</h2>
        <span className="folder-bar-actions">
          {editing && (
            <button className="btn btn-small" onClick={() => void window.api.openAnswerSheetsFolder()}>
              Open folder
            </button>
          )}
          {sheets && sheets.length > 0 && (
            <button className={`btn btn-small${editing ? ' btn-primary' : ''}`} onClick={() => setEditing(!editing)}>
              {editing ? 'Done editing' : 'Edit'}
            </button>
          )}
          <button className="btn btn-small btn-primary" onClick={() => void create()}>
            New answer sheet
          </button>
        </span>
      </div>
      {message && <p className="helper error">{message}</p>}
      {sheets && sheets.length === 0 && <p className="helper">A Word file you type your answers in: one numbered question per part, with the question pasted from the school site and your answer under it. Word opens it too.</p>}
      {sheets && sheets.length > 0 && (
        <div className="tile-grid">
          {sheets.map((file) => (
            <div key={file.path} className={`tile-wrap${editing ? ' editing' : ''}`}>
              <button className="card card-clickable tile tile-sheet" onClick={() => onOpen(file)}>
                <span className="tile-name" title={sheetName(file)}>
                  {sheetName(file)}
                </span>
                <span className="pill-label">Edited {new Date(file.modified).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
              </button>
              {editing && (
                <span className="tile-tools">
                  <button className="icon-btn icon-btn-small" onClick={() => setRenaming(file)} title="Rename" aria-label={`Rename ${sheetName(file)}`}>
                    <PencilIcon />
                  </button>
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      {renaming && (
        <SheetRenameDialog
          file={renaming}
          onClose={() => setRenaming(null)}
          onDone={() => {
            setRenaming(null)
            load()
          }}
        />
      )}
    </section>
  )
}

/** Renames an answer sheet on disk (.docx kept). */
function SheetRenameDialog({ file, onClose, onDone }: { file: FileEntry; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(sheetName(file))
  const [problem, setProblem] = useState<string | null>(null)
  return (
    <Dialog title="Rename answer sheet" onClose={onClose}>
      <form
        className="lesson-edit"
        onSubmit={(e) => {
          e.preventDefault()
          window.api.renameAnswerSheet(file.path, name).then(onDone, (error) => setProblem(errorText(error)))
        }}
      >
        <label className="lesson-field">
          <span className="field-label">Name</span>
          <input className="input" value={name} onChange={(e) => (setName(e.target.value), setProblem(null))} maxLength={200} autoFocus onFocus={(e) => e.currentTarget.select()} />
        </label>
        <p className={`helper${problem ? ' error' : ''}`}>{problem ?? 'Such as the subject: “Biology”. It stays a Word file (.docx). Close it in Word first.'}</p>
        <div className="dialog-actions">
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" type="submit" disabled={!name.trim()}>
            Rename
          </button>
        </div>
      </form>
    </Dialog>
  )
}
