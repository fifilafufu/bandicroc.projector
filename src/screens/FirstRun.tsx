import { useState } from 'react'
import { FolderIcon } from '../components/icons'
import { Tour } from '../tour/Tour'

const MESSAGES = {
  'not-a-folder': 'That is a file, not a folder. Drop the whole main folder.',
  missing: 'That folder could not be found. Try picking it again.'
}

export function FirstRun({ onChosen, notice }: { onChosen: (path: string) => void; notice?: React.ReactNode }) {
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function chooseFolder(path: string) {
    const check = await window.api.checkFolder(path)
    if (check === 'ok') onChosen(path)
    else setError(MESSAGES[check])
  }

  async function pick() {
    const path = await window.api.pickFolder()
    if (path) await chooseFolder(path)
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    const files = [...e.dataTransfer.files]
    if (files.length !== 1) {
      setError('Drop just one folder: your main folder.')
      return
    }
    void chooseFolder(window.api.pathForDropped(files[0]))
  }

  return (
    <section
      className="card dropzone"
      data-tour="pick-folder"
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false)
      }}
      onDrop={onDrop}
    >
      <span className="dropzone-icon" aria-hidden="true">
        <FolderIcon />
      </span>
      <h2>Your main folder</h2>
      {notice && <p className="notice">{notice}</p>}
      <p className="helper">Pick the main folder that holds your PDFs and images, for example your class materials. You only need to do this once.</p>
      <button className="btn btn-primary btn-big" onClick={pick}>
        Choose folder
      </button>
      <p className="dropzone-hint">
        <FolderIcon /> or drag the folder here from Explorer
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <Tour id="firstRun" />
      {dragOver && (
        <div className="drop-overlay">
          <div className="drop-overlay-box">Drop the folder to use it</div>
        </div>
      )}
    </section>
  )
}
