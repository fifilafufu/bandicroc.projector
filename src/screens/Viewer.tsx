import type { FileEntry } from '../../shared/types'
import { ImageViewer } from '../viewer/ImageViewer'
import { PdfViewer } from '../viewer/PdfViewer'

interface Props {
  file: FileEntry
  pdfSidebar: boolean
  onPdfSidebarChange: (shown: boolean) => void
}

export function Viewer({ file, pdfSidebar, onPdfSidebarChange }: Props) {
  if (file.type === 'image') return <ImageViewer key={file.path} file={file} />
  return <PdfViewer key={file.path} file={file} sidebar={pdfSidebar} onSidebarChange={onPdfSidebarChange} />
}
