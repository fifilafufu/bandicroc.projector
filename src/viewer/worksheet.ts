// A Word worksheet as the viewer needs it: marked for showing, and written with the answers for saving.
import JSZip from 'jszip'
import { addImageRelationship, addInlinePicture, blockParagraphs, ensurePngType, markParagraphs, paragraphText, setOwnerLine, setParagraphText, setRangeLook, type TextLook } from '../../shared/docx'

const PART = 'word/document.xml'
const RELS = 'word/_rels/document.xml.rels'
const TYPES = '[Content_Types].xml'
const DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const EMPTY_RELS = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>'

/** What changed in one paragraph, by its place among the paragraphs. */
export interface Answer {
  index: number
  /** Its new text, when the text changed. */
  text?: string
  /** Highlights and text colours, on letters of the new text. */
  looks: { from: number; to: number; look: TextLook }[]
  /** Drawings to put at its end, as PNG files with their size on the page in pixels. */
  pictures: { png: Uint8Array; width: number; height: number }[]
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
 * the one in the file. `texts` are the paragraphs' texts as the file has them.
 */
export async function forViewing(bytes: Uint8Array): Promise<{ bytes: Uint8Array; texts: string[] }> {
  const { zip, doc } = await open(bytes)
  const texts = blockParagraphs(doc).map(paragraphText)
  markParagraphs(doc)
  return { bytes: await close(zip, doc), texts }
}

/**
 * The file with the answers written in: new text, highlights and text colours, and drawings as pictures (each a new
 * part of the file, linked from the document). `owner`: my name, as the first line of the page.
 */
export async function withAnswers(bytes: Uint8Array, answers: Answer[], owner: string): Promise<Uint8Array> {
  const { zip, doc } = await open(bytes)
  const paragraphs = blockParagraphs(doc)
  const pictures = answers.some((a) => a.pictures.length > 0)
  const rels = pictures ? parseXml((await zip.file(RELS)?.async('string')) ?? EMPTY_RELS) : null
  let number = 1
  for (const answer of answers) {
    const paragraph = paragraphs[answer.index]
    if (!paragraph) continue
    if (answer.text !== undefined) setParagraphText(paragraph, answer.text)
    for (const { from, to, look } of answer.looks) setRangeLook(paragraph, from, to, look)
    for (const picture of answer.pictures) {
      while (zip.file(`word/media/bpdraw${number}.png`)) number++
      zip.file(`word/media/bpdraw${number}.png`, picture.png, { createFolders: false })
      addInlinePicture(paragraph, addImageRelationship(rels!, `media/bpdraw${number}.png`), picture.width, picture.height)
    }
  }
  if (rels) {
    writeXml(zip, RELS, rels)
    const types = parseXml(await zip.file(TYPES)!.async('string'))
    ensurePngType(types)
    writeXml(zip, TYPES, types)
  }
  // Last, so the places of the paragraphs above are still the ones on screen.
  setOwnerLine(doc, owner)
  return close(zip, doc)
}

/** What a paragraph on screen says: line breaks as \n. A drawing box isn't text. */
export function shownText(el: Node): string {
  if (el.nodeType === Node.TEXT_NODE) return (el as Text).data
  if (el.nodeName === 'BR') return '\n'
  if (el instanceof HTMLElement && el.dataset.bpDraw !== undefined) return ''
  let out = ''
  for (const child of el.childNodes) out += shownText(child)
  return out
}

/** A tab is drawn as a wide space; both count as the same letter when the screen is compared with the file. */
export const sameLetters = (text: string): string => text.replace(/ /g, '\t')
