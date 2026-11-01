import { useEffect, useLayoutEffect, useState } from 'react'
import { fileUrl, type Category, type CategoryView, type FileEntry, type FileSection } from '../../shared/types'
import { FileIcon, GridIcon, ImageIcon, ListIcon } from '../components/icons'

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function CategoryScreen({
  category,
  view,
  onViewChange,
  onOpenFile,
  scrollRef,
  initialScroll,
  onFolderMissing
}: {
  category: Category
  view: CategoryView
  onViewChange: (view: CategoryView) => void
  onOpenFile: (file: FileEntry) => void
  scrollRef: React.RefObject<HTMLElement | null>
  initialScroll: number
  onFolderMissing: () => void
}) {
  const [sections, setSections] = useState<FileSection[] | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = () =>
      window.api.listCategoryFiles(category.path).then(
        (list) => !cancelled && setSections(list),
        () => !cancelled && onFolderMissing()
      )
    load()
    // Live watching comes in PLAN 1.5; until then refresh when you come back to the app.
    window.addEventListener('focus', load)
    return () => {
      cancelled = true
      window.removeEventListener('focus', load)
    }
  }, [category.path, onFolderMissing])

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
          <p className="helper">No PDF or PNG files in this category yet. Add files to the folder in Explorer and they will show up here.</p>
        </section>
      )}

      {sections.map((section) => (
        <section key={section.title} className="file-section">
          {section.title && <h3 className="section-title">{section.title}</h3>}
          {view === 'list' ? (
            <div className="file-list">
              {section.files.map((f) => (
                <button key={f.path} className="file-row" onClick={() => onOpenFile(f)}>
                  <span className={`file-badge ${f.type}`}>{f.type === 'pdf' ? <FileIcon /> : <ImageIcon />}</span>
                  <span className="file-name">{f.name}</span>
                  <span className="file-meta">{dateFormat.format(f.modified)}</span>
                  <span className="file-meta file-size">{formatSize(f.size)}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="file-grid">
              {section.files.map((f) => (
                <button key={f.path} className="file-card" onClick={() => onOpenFile(f)}>
                  <span className="file-thumb">
                    {f.type === 'png' ? (
                      <img src={fileUrl(f.path)} alt="" loading="lazy" draggable={false} />
                    ) : (
                      <span className="file-badge pdf big">
                        <FileIcon />
                        PDF
                      </span>
                    )}
                  </span>
                  <span className="file-name">{f.name}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      ))}
    </>
  )
}
