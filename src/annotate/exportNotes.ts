// Merges a file's notes with the file into a PDF/PNG/JPG in "Import-export notes".
import type { FileEntry } from '../../shared/types'
import { openPdf } from '../viewer/pdf'
import { annotatedImage } from './exportImage'
import { annotatedPdf } from './exportPdf'
import type { PageMarks } from './model'

/**
 * Exports the saved notes of `file` (by its original path). An image comes out turned as it is shown, and one with no
 * notes yet is exported as it is (turned). Resolves to the exported file's path from the app folder on.
 */
export async function exportNotes(file: FileEntry): Promise<string> {
  const notes = await window.api.openNotes(file.path).catch((e) => {
    if (file.type === 'image') return null
    throw e
  })
  const source = await window.api.readFile(notes?.base ?? file.path)
  const marks = (notes?.marks ?? {}) as PageMarks
  const merged = file.type === 'pdf' ? await mergedPdf(source, marks) : await mergedImage(file, source, marks)
  return window.api.exportNoteCopy(file.path, merged)
}

async function mergedImage(file: FileEntry, source: Uint8Array, marks: PageMarks): Promise<Uint8Array> {
  const { imageRotation } = await window.api.getSettings()
  return annotatedImage(source, /\.png$/i.test(file.name) ? 'png' : 'jpeg', marks[0] ?? [], imageRotation[file.path.toLowerCase()] ?? 0)
}

async function mergedPdf(source: Uint8Array, marks: PageMarks): Promise<Uint8Array> {
  // pdf.js takes over the bytes it's given, so it gets its own copy.
  const loading = openPdf(source.slice())
  const doc = await loading.promise
  try {
    const { ownerName, signWork } = await window.api.getSettings()
    return await annotatedPdf(source, marks, async (page) => (await doc.getPage(page + 1)).getViewport({ scale: 1 }).transform, signWork ? ownerName : '')
  } finally {
    await loading.destroy()
  }
}
