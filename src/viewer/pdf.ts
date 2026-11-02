// pdf.js setup. Parsing runs in a worker; fonts, CMaps and image decoders are bundled under ./pdfjs/
// (copied from pdfjs-dist by the build, see electron.vite.config.ts) so everything works offline.

import { GlobalWorkerOptions, getDocument, type PDFDocumentLoadingTask } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

const asset = (dir: string): string => new URL(`./pdfjs/${dir}/`, document.baseURI).href

export function openPdf(data: Uint8Array): PDFDocumentLoadingTask {
  return getDocument({
    data,
    cMapUrl: asset('cmaps'),
    cMapPacked: true,
    standardFontDataUrl: asset('standard_fonts'),
    wasmUrl: asset('wasm'),
    iccUrl: asset('iccs')
  })
}

/** Biggest canvas drawn for one page; past this, very high zoom gets slightly softer instead of using huge memory. */
export const MAX_CANVAS_PIXELS = 2 ** 25
