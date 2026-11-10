import { useState } from 'react'
import type { Category } from '../../shared/types'
import { useFolderRefresh } from '../app/useFolderRefresh'
import { CalendarButton } from '../components/CalendarButton'
import { HiddenPath } from '../components/HiddenPath'
import grapePhoto from '../assets/niagara-grape.jpg'

export function Home({
  mainFolder,
  onFolderMissing,
  onChangeFolder,
  onOpenCategory,
  onOpenCalendar
}: {
  mainFolder: string
  onFolderMissing: () => void
  onChangeFolder: () => void
  onOpenCategory: (category: Category) => void
  onOpenCalendar: () => void
}) {
  const [categories, setCategories] = useState<Category[] | null>(null)

  useFolderRefresh(() => {
    window.api.listCategories(mainFolder).then(setCategories, onFolderMissing)
  }, [mainFolder, onFolderMissing])

  if (!categories) return null

  const folderBar = (
    <div className="folder-bar">
      <span className="helper">
        Folder: <HiddenPath path={mainFolder} />
      </span>
      <button className="btn btn-small" onClick={onChangeFolder}>
        Change folder
      </button>
    </div>
  )

  const calendar = (
    <>
      <CalendarButton onClick={onOpenCalendar} />
      <figure className="home-grape">
        <img src={grapePhoto} alt="A bunch of green Niagara grapes" />
        <figcaption>Niagara grapes · photo by andrew leahey, CC BY-SA 2.0</figcaption>
      </figure>
    </>
  )

  if (categories.length === 0) {
    return (
      <>
        {calendar}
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
      {calendar}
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
