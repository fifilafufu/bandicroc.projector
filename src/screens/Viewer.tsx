import { useEffect, useState } from 'react'
import type { FileEntry, NotesOpened } from '../../shared/types'
import type { PageMarks } from '../annotate/model'
import { useAnnotations } from '../annotate/useAnnotations'
import type { LeaveGuard, ViewerSession } from '../annotate/useSaveCopy'
import { DocxViewer } from '../viewer/DocxViewer'
import { ImageViewer } from '../viewer/ImageViewer'
import { PdfViewer } from '../viewer/PdfViewer'

interface Props {
  file: FileEntry
  /** Open the file's notes version instead of the original. */
  notes: boolean
  /** A Word worksheet opens ready to type in. */
  fill?: boolean
  leaveGuard: React.RefObject<LeaveGuard | null>
  pdfSidebar: boolean
  onPdfSidebarChange: (shown: boolean) => void
  /** Fill in: answer boxes grow with each new line. */
  fillGrows: boolean
  onFillGrowsChange: (grows: boolean) => void
  /** My name, at the start of the file name of a filled-in worksheet. */
  ownerName: string
  onOwnerName: (name: string) => Promise<unknown>
}

export function Viewer(props: Props) {
  // Keyed by file, so test mode and marks start fresh for each file.
  const key = `${props.file.path}|${props.notes}`
  // A Word file has no marks: it is filled in, as a copy.
  if (props.file.type === 'word') return <DocxViewer key={key} file={props.file} notes={props.notes} startFilling={props.fill} leaveGuard={props.leaveGuard} ownerName={props.ownerName} onOwnerName={props.onOwnerName} grows={props.fillGrows} onGrowsChange={props.onFillGrowsChange} />
  return props.notes ? <NotesViewer key={key} {...props} /> : <FileViewer key={key} {...props} original={props.file.path} opened="original" />
}

/** The notes version is the original (or an older copy's base page) with the saved marks on top, so they stay editable. */
function NotesViewer(props: Props) {
  const [notes, setNotes] = useState<NotesOpened | null>(null)
  useEffect(() => {
    let cancelled = false
    window.api.openNotes(props.file.path).then((n) => !cancelled && setNotes(n))
    return () => {
      cancelled = true
    }
  }, [props.file.path])
  if (!notes) return null
  const file = notes.base ? { ...props.file, path: notes.base } : props.file
  return <FileViewer {...props} file={file} original={props.file.path} opened="notes" initialMarks={notes.marks as PageMarks} />
}

function FileViewer({
  file,
  original,
  opened,
  initialMarks,
  leaveGuard,
  pdfSidebar,
  onPdfSidebarChange
}: Props & { original: string; opened: ViewerSession['opened']; initialMarks?: PageMarks }) {
  const annotations = useAnnotations(initialMarks)
  const session = { opened, original, leaveGuard }
  if (file.type === 'image') return <ImageViewer file={file} annotations={annotations} session={session} />
  return <PdfViewer file={file} sidebar={pdfSidebar} onSidebarChange={onPdfSidebarChange} annotations={annotations} session={session} />
}
