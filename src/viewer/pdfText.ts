// The text of each PDF page, read once and shared by the text layer (selecting) and Ctrl+F (finding), so both see
// the same pieces in the same order.

import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { TextContent, TextItem } from 'pdfjs-dist/types/src/display/api'
import { mergeTextItems } from './textMerge'

const cache = new WeakMap<PDFDocumentProxy, Map<number, Promise<TextContent>>>()

/** A page's text with touching pieces joined (see textMerge.ts). `index` counts from 0. */
export function pageText(doc: PDFDocumentProxy, index: number): Promise<TextContent> {
  let pages = cache.get(doc)
  if (!pages) cache.set(doc, (pages = new Map()))
  let text = pages.get(index)
  if (!text) {
    text = doc
      .getPage(index + 1)
      .then((page) => page.getTextContent())
      .then((content) => ({ ...content, items: mergeTextItems(content.items) }))
    // A failed read is tried again next time instead of staying failed.
    text.catch(() => pages!.delete(index))
    pages.set(index, text)
  }
  return text
}

/** The text pieces of a page in text-layer order: one per span pdf.js makes (marked-content markers left out). */
export function textItems(content: TextContent): TextItem[] {
  return content.items.filter((item): item is TextItem => 'str' in item)
}
