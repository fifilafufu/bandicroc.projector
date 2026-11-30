// A Word worksheet as the viewer needs it: marked for showing, and written with the answers for saving.
import JSZip from 'jszip'
import { answerFont, blockParagraphs, holdsBreak, holdsPicture, markParagraphs, nearbyFont, paragraphText, removeOwnerLine, setOwnerLine, setParagraphText, setRangeLook, type TextLook } from '../../shared/docx'

const PART = 'word/document.xml'
const DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'

/** What changed in one paragraph, by its place among the paragraphs. */
export interface Answer {
  index: number
  /** Its new text, when the text changed. */
  text?: string
  /** Highlights and text colours, on letters of the new text. */
  looks: { from: number; to: number; look: TextLook }[]
  /** An empty line an answer above has used up: it is left out of the file, so the answer takes its place. */
  remove?: boolean
}

function parseXml(text: string): Document {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length > 0) throw new Error('This Word file can’t be read')
  return doc
}

function writeXml(zip: JSZip, path: string, doc: Document): void {
  const xml = new XMLSerializer().serializeToString(doc)
  zip.file(path, xml.startsWith('<?xml') ? xml : DECLARATION + xml, { createFolders: false })
}

async function open(bytes: Uint8Array): Promise<{ zip: JSZip; doc: Document }> {
  const zip = await JSZip.loadAsync(bytes)
  const part = zip.file(PART)
  if (!part) throw new Error('Not a Word file')
  return { zip, doc: parseXml(await part.async('string')) }
}

/** The same zip with the document part replaced: every part that wasn't touched stays as it was. */
function close(zip: JSZip, doc: Document): Promise<Uint8Array> {
  writeXml(zip, PART, doc)
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}

/**
 * The file as it is shown: every paragraph carries a bookmark (`paragraphMark`), so the one on screen can be matched to
 * the one in the file. `texts` are the paragraphs' texts as the file has them; `fonts`, for each empty one, the font
 * and size an answer typed there gets in the file (`answerFont`), so the screen shows it the same; `pictures`, which
 * ones hold a picture (`holdsPicture`); `breaks`, which ones hold a page or section break (`holdsBreak`), never taken
 * out.
 */
export async function forViewing(
  bytes: Uint8Array
): Promise<{ bytes: Uint8Array; texts: string[]; fonts: ({ family?: string; points?: number } | null)[]; pictures: boolean[]; breaks: boolean[] }> {
  const { zip, doc } = await open(bytes)
  const paragraphs = blockParagraphs(doc)
  const texts = paragraphs.map(paragraphText)
  const fonts = texts.map((text, i) => (text.trim() === '' ? answerFont(paragraphs, i) : null))
  const pictures = paragraphs.map(holdsPicture)
  const breaks = paragraphs.map(holdsBreak)
  markParagraphs(doc)
  return { bytes: await close(zip, doc), texts, fonts, pictures, breaks }
}

/**
 * The file with the answers written in: new text, highlights and text colours. `owner`: my name, as the first line of
 * the page.
 */
export async function withAnswers(bytes: Uint8Array, answers: Answer[], owner: string): Promise<Uint8Array> {
  const { zip, doc } = await open(bytes)
  const paragraphs = blockParagraphs(doc)
  for (const answer of answers) {
    const paragraph = paragraphs[answer.index]
    if (!paragraph || answer.remove) continue
    if (answer.text !== undefined) setParagraphText(paragraph, answer.text, nearbyFont(paragraphs, answer.index))
    for (const { from, to, look } of answer.looks) setRangeLook(paragraph, from, to, look)
  }
  // Used-up empty lines go after the answers are in, so every place above still matches the screen; a table cell
  // always keeps at least one paragraph, as Word needs.
  for (const answer of answers) {
    const paragraph = paragraphs[answer.index]
    // A page or section break is never taken out with its line.
    if (!answer.remove || !paragraph?.parentNode || holdsBreak(paragraph)) continue
    const siblings = Array.from(paragraph.parentNode.childNodes).filter((n) => (n as Element).localName === 'p')
    if (siblings.length > 1) paragraph.parentNode.removeChild(paragraph)
  }
  // Last, so the places of the paragraphs above are still the ones on screen. No name (Sign my work off): none on the page.
  if (owner.trim()) setOwnerLine(doc, owner)
  else removeOwnerLine(doc)
  return close(zip, doc)
}

/** What a paragraph on screen says: line breaks as \n. */
export function shownText(el: Node): string {
  if (el.nodeType === Node.TEXT_NODE) return (el as Text).data
  if (el.nodeName === 'BR') return '\n'
  let out = ''
  for (const child of el.childNodes) {
    // A line typed with Enter can come as a block of its own (Chromium wraps it in a div): it starts on a new line,
    // and an empty one holds just a line break.
    if (child.nodeName === 'DIV') {
      const line = shownText(child)
      out += (out === '' ? '' : '\n') + (line === '\n' ? '' : line)
    } else out += shownText(child)
  }
  return out
}

/** A tab is drawn as a wide space; both count as the same letter when the screen is compared with the file. */
export const sameLetters = (text: string): string => text.replace(/ /g, '\t')
