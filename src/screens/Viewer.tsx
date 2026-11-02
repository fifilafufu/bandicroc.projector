import type { FileEntry } from '../../shared/types'
import { useAnnotations } from '../annotate/useAnnotations'
import { ImageViewer } from '../viewer/ImageViewer'
import { PdfViewer } from '../viewer/PdfViewer'

interface Props {
  file: FileEntry
  pdfSidebar: boolean
  onPdfSidebarChange: (shown: boolean) => void
}

export function Viewer(props: Props) {
  // Keyed by file, so test mode and marks start fresh for each file.
  return <FileViewer key={props.file.path} {...props} />
}

function FileViewer({ file, pdfSidebar, onPdfSidebarChange }: Props) {
  const annotations = useAnnotations()
  if (file.type === 'image') return <ImageViewer file={file} annotations={annotations} />
  return <PdfViewer file={file} sidebar={pdfSidebar} onSidebarChange={onPdfSidebarChange} annotations={annotations} />
}
