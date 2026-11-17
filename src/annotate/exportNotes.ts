// Merges a file's notes with the file into a PDF/PNG/JPG in "Import-export notes".
import type { FileEntry } from '../../shared/types'
import { openPdf } from '../viewer/pdf'
import { annotatedImage } from './exportImage'
import { annotatedPdf } from './exportPdf'
import type { PageMarks } from './model'

/** Exports the saved notes of `file`. Resolves to the exported file's path from the app folder on. */
export async function exportNotes(file: FileEntry): Promise<string> {
  const { marks, base } = await window.api.openNotes(file.path)
  const source = await window.api.readFile(base ?? file.path)
  const merged = file.type === 'pdf' ? await mergedPdf(source, marks as PageMarks) : await mergedImage(file, source, marks as PageMarks)
  return window.api.exportNoteCopy(file.path, merged)
}

function mergedImage(file: FileEntry, source: Uint8Array, marks: PageMarks): Promise<Uint8Array> {
  return annotatedImage(source, /\.png$/i.test(file.name) ? 'png' : 'jpeg', marks[0] ?? [])
}

async function mergedPdf(source: Uint8Array, marks: PageMarks): Promise<Uint8Array> {
  // pdf.js takes over the bytes it's given, so it gets its own copy.
  const loading = openPdf(source.slice())
  const doc = await loading.promise
  try {
    return await annotatedPdf(source, marks, async (page) => (await doc.getPage(page + 1)).getViewport({ scale: 1 }).transform)
  } finally {
    await loading.destroy()
  }
}
