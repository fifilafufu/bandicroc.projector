import { useEffect, useState } from 'react'
import type { FileEntry } from '../../shared/types'
import type { PageMarks } from '../annotate/model'
import { useAnnotations } from '../annotate/useAnnotations'
import type { LeaveGuard, ViewerSession } from '../annotate/useSaveCopy'
import { ImageViewer } from '../viewer/ImageViewer'
import { PdfViewer } from '../viewer/PdfViewer'

interface Props {
  file: FileEntry
  /** Open the file's notes version instead of the original. */
  notes: boolean
  leaveGuard: React.RefObject<LeaveGuard | null>
  pdfSidebar: boolean
  onPdfSidebarChange: (shown: boolean) => void
}

export function Viewer(props: Props) {
  // Keyed by file, so test mode and marks start fresh for each file.
  const key = `${props.file.path}|${props.notes}`
  return props.notes ? <NotesViewer key={key} {...props} /> : <FileViewer key={key} {...props} opened="original" />
}

/**
 * The notes version is the original with the saved marks on top, so they can still be changed. A copy without saved
 * marks (made before they were kept) can only be looked at.
 */
function NotesViewer(props: Props) {
  const [marks, setMarks] = useState<PageMarks | null | undefined>(undefined)
  useEffect(() => {
    let cancelled = false
    window.api.loadNoteMarks(props.file.path).then((m) => !cancelled && setMarks(m as PageMarks | null))
    return () => {
      cancelled = true
    }
  }, [props.file.path])
  if (marks === undefined) return null
  if (marks) return <FileViewer {...props} opened="notes" initialMarks={marks} />
  return <FileViewer {...props} file={{ ...props.file, path: props.file.notes!.path }} opened="view-only" />
}

function FileViewer({
  file,
  opened,
  initialMarks,
  leaveGuard,
  pdfSidebar,
  onPdfSidebarChange
}: Props & { opened: ViewerSession['opened']; initialMarks?: PageMarks }) {
  const annotations = useAnnotations(initialMarks)
  const session = { opened, leaveGuard }
  if (file.type === 'image') return <ImageViewer file={file} annotations={annotations} session={session} />
  return <PdfViewer file={file} sidebar={pdfSidebar} onSidebarChange={onPdfSidebarChange} annotations={annotations} session={session} />
}
