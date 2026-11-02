import { useState } from 'react'
import { fileUrl, type FileEntry } from '../../shared/types'

/**
 * Stand-in viewer: PNG/JPG fitted to the window, PDF in Chromium's built-in viewer.
 * Replaced by the zoomable image viewer (PLAN 1.6) and the pdf.js viewer (PLAN 1.7).
 */
export function Viewer({ file }: { file: FileEntry }) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div className="stage stage-message">
        <p>This file could not be opened. It may have been moved, deleted or damaged.</p>
      </div>
    )
  }

  return (
    <div className="stage">
      {file.type === 'image' ? (
        <img className="stage-image" src={fileUrl(file.path)} alt={file.name} draggable={false} onError={() => setFailed(true)} />
      ) : (
        <iframe className="stage-pdf" src={fileUrl(file.path)} title={file.name} />
      )}
    </div>
  )
}
