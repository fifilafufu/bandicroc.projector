import type { FileEntry } from '../../shared/types'
import { ImageViewer } from '../viewer/ImageViewer'
import { PdfViewer } from '../viewer/PdfViewer'

export function Viewer({ file }: { file: FileEntry }) {
  if (file.type === 'image') return <ImageViewer key={file.path} file={file} />
  return <PdfViewer key={file.path} file={file} />
}
