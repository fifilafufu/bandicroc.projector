import { useEffect, useState } from 'react'
import type { Category } from '../../shared/types'

export function Home({
  mainFolder,
  onFolderMissing,
  onChangeFolder,
  onOpenCategory
}: {
  mainFolder: string
  onFolderMissing: () => void
  onChangeFolder: () => void
  onOpenCategory: (category: Category) => void
}) {
  const [categories, setCategories] = useState<Category[] | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = () =>
      window.api.listCategories(mainFolder).then(
        (list) => !cancelled && setCategories(list),
        () => !cancelled && onFolderMissing()
      )
    load()
    // Pick up folders renamed or added in Explorer when you come back to the app. Live watching comes in PLAN 1.5.
    window.addEventListener('focus', load)
    return () => {
      cancelled = true
      window.removeEventListener('focus', load)
    }
  }, [mainFolder, onFolderMissing])

  if (!categories) return null

  const folderBar = (
    <div className="folder-bar">
      <span className="helper">
        Folder: <code className="path">{mainFolder}</code>
      </span>
      <button className="btn btn-small" onClick={onChangeFolder}>
        Change folder
      </button>
    </div>
  )

  if (categories.length === 0) {
    return (
      <>
        {folderBar}
        <section className="card">
          <h2>No categories yet</h2>
          <p className="helper">This folder has no subfolders. Add a folder for each subject or type of material, and it will show up here.</p>
        </section>
      </>
    )
  }

  return (
    <>
      {folderBar}
      <div className="tile-grid">
        {categories.map((c) => (
          <button key={c.path} className="card card-clickable tile" onClick={() => onOpenCategory(c)}>
            <h3 className="tile-name">{c.name}</h3>
            <div className="tile-count">
              <span className="tile-number">{c.fileCount}</span>
              <span className="pill-label">{c.fileCount === 1 ? 'file' : 'files'}</span>
            </div>
          </button>
        ))}
      </div>
    </>
  )
}
