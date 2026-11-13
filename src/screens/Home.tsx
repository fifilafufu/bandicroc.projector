import { useState } from 'react'
import type { Category } from '../../shared/types'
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
  hiddenNames,
  onAddFolder,
  onChangeFolder,
  onRemoveFolder,
  onRename,
  onToggleHidden,
  onOpenCategory,
  onOpenCalendar
}: {
  mainFolders: string[]
  folderNames: Record<string, string>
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
      <CalendarButton onClick={onOpenCalendar} />
      <Tour id="home" />
      {mainFolders.map((folder, index) => (
        <FolderSection
          key={folder}
          folder={folder}
          first={index === 0}
          folderNames={folderNames}
          hiddenNames={hiddenNames}
          onChange={() => onChangeFolder(index)}
          onRemove={() => onRemoveFolder(index)}
          onRename={setRenaming}
          onToggleHidden={onToggleHidden}
          onOpenCategory={onOpenCategory}
        />
      ))}
      <div className="folder-add">
        <button className="btn btn-small" onClick={() => void add()}>
          Add a folder…
        </button>
        <span className="helper">{message ?? 'Or drag one here from Explorer. Its subfolders show as tiles of their own.'}</span>
      </div>
      {renaming && (
        <RenameDialog
          category={renaming}
          shown={folderNames[renaming.path] ?? ''}
          onClose={() => setRenaming(null)}
          onSave={(name) => {
            onRename(renaming.path, name)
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

/** One main folder: its bar and the tiles of its subfolders. */
function FolderSection({
  folder,
  first,
  folderNames,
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
  hiddenNames: string[]
  onChange: () => void
  onRemove: () => void
  onRename: (category: Category) => void
  onToggleHidden: (path: string) => void
  onOpenCategory: (category: Category) => void
}) {
  const [categories, setCategories] = useState<Category[] | null>(null)
  const [missing, setMissing] = useState(false)

  useFolderRefresh(() => {
    window.api.listCategories(folder).then(
      (found) => {
        setCategories(found)
        setMissing(false)
      },
      () => setMissing(true)
    )
  }, [folder])

  return (
    <section className="folder-section">
      <div className="folder-bar" data-tour={first ? 'main-folder' : undefined}>
        <span className="helper">
          Folder: <HiddenPath path={folder} />
        </span>
        <span className="folder-bar-actions">
          <button className="btn btn-small" onClick={onChange}>
            Change…
          </button>
          <button className="btn btn-small btn-ghost" onClick={onRemove} title="Takes it off Home. Nothing on disk changes.">
            Remove
          </button>
        </span>
      </div>
      {missing ? (
        <p className="notice">Folder not found. It may have been moved or renamed: pick it again with Change…, or Remove it.</p>
      ) : categories && categories.length === 0 ? (
        <p className="helper">This folder has no subfolders. Add a folder for each subject or type of material, and it will show up here.</p>
      ) : (
        <div className="tile-grid">
          {categories?.map((c, i) => {
            const hidden = hiddenNames.includes(c.path)
            const label = categoryLabel(c, folderNames, hiddenNames)
            return (
              <div key={c.path} className="tile-wrap" data-tour={first && i === 0 ? 'first-tile' : undefined}>
                <button className="card card-clickable tile" onClick={() => onOpenCategory(c)} aria-label={hidden ? 'Hidden folder' : undefined}>
                  <h3 className="tile-name">{label}</h3>
                  <div className="tile-count">
                    <span className="tile-number">{c.fileCount}</span>
                    <span className="pill-label">{c.fileCount === 1 ? 'file' : 'files'}</span>
                  </div>
                </button>
                <span className="tile-tools" data-tour={first && i === 0 ? 'tile-tools' : undefined}>
                  <button className="icon-btn icon-btn-small" onClick={() => onRename(c)} title="Rename in the app" aria-label={`Rename ${hidden ? 'this folder' : label} in the app`}>
                    <PencilIcon />
                  </button>
                  <button className="icon-btn icon-btn-small" onClick={() => onToggleHidden(c.path)} title={hidden ? 'Show the name' : 'Hide the name'} aria-label={hidden ? 'Show the name' : `Hide the name ${label}`} aria-pressed={hidden}>
                    {hidden ? <EyeIcon /> : <EyeOffIcon />}
                  </button>
                </span>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

/** Sets the name a category shows in the app. The real folder keeps its name. */
function RenameDialog({ category, shown, onClose, onSave }: { category: Category; shown: string; onClose: () => void; onSave: (name: string) => void }) {
  const [name, setName] = useState(shown)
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
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Such as Maths" maxLength={60} autoFocus />
        </label>
        <p className="helper">Only the app shows this name; the folder on disk keeps its own. Leave it empty to show the real name again.</p>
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
