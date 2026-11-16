// A Word worksheet as the viewer needs it: marked for showing, and written with the answers for saving.
import JSZip from 'jszip'
import { blockParagraphs, markParagraphs, paragraphText, setParagraphText } from '../../shared/docx'

const PART = 'word/document.xml'
const DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'

async function open(bytes: Uint8Array): Promise<{ zip: JSZip; doc: Document }> {
  const zip = await JSZip.loadAsync(bytes)
  const part = zip.file(PART)
  if (!part) throw new Error('Not a Word file')
  const doc = new DOMParser().parseFromString(await part.async('string'), 'application/xml')
  if (doc.getElementsByTagName('parsererror').length > 0) throw new Error('This Word file can’t be read')
  return { zip, doc }
}

/** The same zip with only the document part replaced: every other part of the file stays as it was. */
function close(zip: JSZip, doc: Document): Promise<Uint8Array> {
  const xml = new XMLSerializer().serializeToString(doc)
  zip.file(PART, xml.startsWith('<?xml') ? xml : DECLARATION + xml, { createFolders: false })
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}

/**
 * The file as it is shown: every paragraph carries a bookmark (`paragraphMark`), so the one on screen can be matched to
 * the one in the file. `texts` are the paragraphs' texts as the file has them.
 */
export async function forViewing(bytes: Uint8Array): Promise<{ bytes: Uint8Array; texts: string[] }> {
  const { zip, doc } = await open(bytes)
  const texts = blockParagraphs(doc).map(paragraphText)
  markParagraphs(doc)
  return { bytes: await close(zip, doc), texts }
}

/** The file with the new text of each changed paragraph (by its place among the paragraphs) written in. */
export async function withAnswers(bytes: Uint8Array, answers: Map<number, string>): Promise<Uint8Array> {
  const { zip, doc } = await open(bytes)
  const paragraphs = blockParagraphs(doc)
  for (const [index, text] of answers) if (paragraphs[index]) setParagraphText(paragraphs[index], text)
  return close(zip, doc)
}

/** What a paragraph on screen says: line breaks as \n. */
export function shownText(el: Node): string {
  if (el.nodeType === Node.TEXT_NODE) return (el as Text).data
  if (el.nodeName === 'BR') return '\n'
  let out = ''
  for (const child of el.childNodes) out += shownText(child)
  return out
}

/** A tab is drawn as a wide space; both count as the same letter when the screen is compared with the file. */
export const sameLetters = (text: string): string => text.replace(/ /g, '\t')
