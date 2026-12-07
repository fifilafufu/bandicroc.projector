import { useEffect, useState } from 'react'
import type { PartWord } from '../../shared/answerSheet'
import type { FileEntry, NotesOpened, Rotation } from '../../shared/types'
import type { PageMarks } from '../annotate/model'
import { useAnnotations } from '../annotate/useAnnotations'
import type { NotesBar } from '../annotate/TestToolbar'
import type { LeaveGuard, ViewerSession } from '../annotate/useSaveCopy'
import { AnswerSheetViewer } from '../viewer/AnswerSheetViewer'
import { DocxViewer } from '../viewer/DocxViewer'
import { ImageViewer } from '../viewer/ImageViewer'
import { PdfViewer } from '../viewer/PdfViewer'
import { imageColors, pdfColors } from '../viewer/docColors'
import { openPdf } from '../viewer/pdf'
import type { DocColors } from '../../shared/docTheme'
import type { Resume } from '../viewer/resume'

interface Props {
  file: FileEntry
  /** Open the file's notes version instead of the original. */
  notes: boolean
  /** A Word worksheet opens ready to type in. */
  fill?: boolean
  leaveGuard: React.RefObject<LeaveGuard | null>
  pdfSidebar: boolean
  /** One page at a time in a PDF (remembered in settings). */
  pdfOnePage?: boolean
  onPdfOnePageChange?: (on: boolean) => void
  /** Where the notes-mode toolbar sits, and moving it (remembered in settings). */
  notesBar?: NotesBar
  /** An answer sheet's word was picked (Question or Zadanie): new sheets start with it. */
  onAnswerWord?: (word: PartWord) => void
  onPdfSidebarChange: (shown: boolean) => void
  /** Fill in: answer boxes grow with each new line. */
  fillGrows: boolean
  onFillGrowsChange: (grows: boolean) => void
  /** My name, at the start of the file name of a filled-in worksheet. */
  ownerName: string
  onOwnerName: (name: string) => Promise<unknown>
  /** Sign my work: my name on Word copies and answer sheets. */
  signWork: boolean
  /** Theme follows the document: given, the file's colours are read and reported (null when it has none). */
  onColors?: (colors: DocColors | null) => void
  /** Reopening at the same place, and Done at the end of the file. */
  resume?: Resume
  /** An image: how far it is turned on screen, and turning it (remembered for the file). */
  rotation?: Rotation
  onRotate?: (rotation: Rotation) => void
  /** Marks were saved in My notes: when reopened, the tab opens on its notes, not the clean original. */
  onNotesSaved?: () => void
}

export function Viewer(props: Props) {
  // Keyed by file, so test mode and marks start fresh for each file.
  const key = `${props.file.path}|${props.notes}`
  useFileColors(props.file, props.onColors)
  // An answer sheet is typed in directly; it is the app's own file.
  if (props.file.answerSheet) return <AnswerSheetViewer key={key} file={props.file} leaveGuard={props.leaveGuard} owner={props.signWork ? props.ownerName : ''} onWord={props.onAnswerWord} resume={props.resume} />
  // A Word file has no marks: it is filled in, as a copy.
  if (props.file.type === 'word') return <DocxViewer key={key} file={props.file} notes={props.notes} startFilling={props.fill} leaveGuard={props.leaveGuard} ownerName={props.ownerName} onOwnerName={props.onOwnerName} signWork={props.signWork} grows={props.fillGrows} onGrowsChange={props.onFillGrowsChange} onColors={props.onColors} resume={props.resume} />
  return props.notes ? <NotesViewer key={key} {...props} /> : <FileViewer key={key} {...props} original={props.file.path} opened="original" />
}

/** Reads the colours of a PDF or an image for Theme follows the document, once per file; a Word file reports its own. */
function useFileColors(file: FileEntry, onColors: Props['onColors']) {
  const wanted = !!onColors
  useEffect(() => {
    if (!onColors || file.type === 'word') {
      // An answer sheet is a plain white page: the chosen theme stays.
      if (onColors && file.answerSheet) onColors(null)
      return
    }
    let current = true
    void (async () => {
      try {
        if (file.type === 'image') return onColors(current ? await imageColors(file.path) : null)
        const task = openPdf(await window.api.readFile(file.path))
        try {
          const colors = await pdfColors(await task.promise)
          if (current) onColors(colors)
        } finally {
          void task.destroy()
        }
      } catch {
        if (current) onColors(null)
      }
    })()
    return () => void (current = false)
  }, [file.path, wanted])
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
  onPdfSidebarChange,
  pdfOnePage = false,
  onPdfOnePageChange,
  resume,
  rotation,
  onRotate,
  onNotesSaved,
  notesBar
}: Props & { original: string; opened: ViewerSession['opened']; initialMarks?: PageMarks }) {
  const annotations = useAnnotations(initialMarks)
  const session = { opened, original, leaveGuard, onNotesSaved }
  if (file.type === 'image') return <ImageViewer file={file} annotations={annotations} notesBar={notesBar} session={session} resume={resume} rotation={rotation} onRotate={onRotate} />
  return <PdfViewer file={file} sidebar={pdfSidebar} onSidebarChange={onPdfSidebarChange} onePage={pdfOnePage} onOnePageChange={onPdfOnePageChange} annotations={annotations} notesBar={notesBar} session={session} resume={resume} />
}
