import { useState } from 'react'
import type { FileEntry } from '../../shared/types'
import { ImageViewer } from '../viewer/ImageViewer'
import { PdfViewer } from '../viewer/PdfViewer'

interface Props {
  file: FileEntry
  pdfSidebar: boolean
  onPdfSidebarChange: (shown: boolean) => void
}

export function Viewer({ file, pdfSidebar, onPdfSidebarChange }: Props) {
  // Test mode (annotation tools) starts off each time a file is opened.
  const [testMode, setTestMode] = useState(false)
  if (file.type === 'image') return <ImageViewer key={file.path} file={file} testMode={testMode} onTestModeChange={setTestMode} />
  return (
    <PdfViewer
      key={file.path}
      file={file}
      sidebar={pdfSidebar}
      onSidebarChange={onPdfSidebarChange}
      testMode={testMode}
      onTestModeChange={setTestMode}
    />
  )
}
