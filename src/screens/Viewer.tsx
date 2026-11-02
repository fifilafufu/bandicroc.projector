import { fileUrl, type FileEntry } from '../../shared/types'
import { ImageViewer } from '../viewer/ImageViewer'

/** Images open in the zoomable viewer; PDFs use Chromium's built-in viewer until the pdf.js viewer (PLAN 1.7). */
export function Viewer({ file }: { file: FileEntry }) {
  if (file.type === 'image') return <ImageViewer key={file.path} file={file} />
  return (
    <div className="stage">
      <iframe className="stage-pdf" src={fileUrl(file.path)} title={file.name} />
    </div>
  )
}
