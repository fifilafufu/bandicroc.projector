// Filling in a Word worksheet: the text of its paragraphs is read from and written into `word/document.xml`, and nothing
// else in the file is touched. Works on any XML DOM (the browser's in the app, xmldom in the tests).

const XML_NS = 'http://www.w3.org/XML/1998/namespace'

/** The name of the bookmark that marks paragraph `i` in the copy handed to the viewer (never saved). */
export const paragraphMark = (i: number): string => `bpfill_${i}`

const isElement = (node: Node): node is Element => node.nodeType === 1
const kids = (el: Element): Element[] => Array.from(el.childNodes).filter(isElement)

function bodyOf(doc: Document): Element | null {
  const root = doc.documentElement
  return root ? (kids(root).find((el) => el.localName === 'body') ?? null) : null
}

/**
 * The paragraphs of the page itself, in order: the ones in the body, in table cells and in content controls. Paragraphs
 * inside another paragraph (text boxes) are left out.
 */
export function blockParagraphs(doc: Document): Element[] {
  const body = bodyOf(doc)
  if (!body) return []
  const ns = body.namespaceURI
  const out: Element[] = []
  const walk = (el: Element): void => {
    for (const child of kids(el)) {
      if (child.localName === 'p' && child.namespaceURI === ns) out.push(child)
      else walk(child)
    }
  }
  walk(body)
  return out
}

/** A piece of a paragraph's text: a run of letters, a tab or a line break. */
interface Piece {
  node: Element
  text: string
}

/** Not text of the paragraph itself: its settings, deleted text, pictures and text boxes. */
const SKIPPED = new Set(['pPr', 'rPr', 'del', 'moveFrom', 'drawing', 'pict', 'object', 'AlternateContent', 'p'])

function pieces(paragraph: Element): Piece[] {
  const ns = paragraph.namespaceURI
  const out: Piece[] = []
  const walk = (el: Element): void => {
    for (const child of kids(el)) {
      if (SKIPPED.has(child.localName)) continue
      if (child.namespaceURI !== ns) walk(child)
      else if (child.localName === 't') out.push({ node: child, text: child.textContent ?? '' })
      else if (child.localName === 'tab') out.push({ node: child, text: '\t' })
      else if (child.localName === 'br') {
        const type = child.getAttributeNS(ns, 'type')
        if (!type || type === 'textWrapping') out.push({ node: child, text: '\n' })
      } else walk(child)
    }
  }
  walk(paragraph)
  return out
}

const PICTURES = new Set(['drawing', 'pict', 'object'])

/**
 * Whether a paragraph holds a picture, a shape or a text box. Such a paragraph is never a place to type: a picture
 * floating over the empty lines under it needs them to keep its room, in the app and in Word.
 */
export function holdsPicture(paragraph: Element): boolean {
  const walk = (el: Element): boolean => kids(el).some((child) => PICTURES.has(child.localName) || walk(child))
  return walk(paragraph)
}

/**
 * Whether a paragraph ends a section (its settings hold the section's page layout) or holds a page or column break.
 * Such a paragraph looks empty but is never taken out of the file.
 */
export function holdsBreak(paragraph: Element): boolean {
  const ns = paragraph.namespaceURI
  const pPr = kids(paragraph).find((el) => el.localName === 'pPr')
  if (pPr && kids(pPr).some((el) => el.localName === 'sectPr')) return true
  const walk = (el: Element): boolean =>
    kids(el).some((child) => {
      if (SKIPPED.has(child.localName)) return false
      if (child.localName === 'br' && ['page', 'column'].includes(child.getAttributeNS(ns, 'type') ?? '')) return true
      return walk(child)
    })
  return walk(paragraph)
}

/** A paragraph's text as typed: tabs as \t, line breaks as \n. */
export const paragraphText = (paragraph: Element): string => pieces(paragraph).map((p) => p.text).join('')

/**
 * Changes a paragraph's text to `text`, touching only the part that differs: text before and after it keeps its runs
 * and their formatting. New text typed over old text (an answer over its ____ line) takes that text's formatting; added
 * text takes the formatting of the text it follows. In an empty paragraph it gets the paragraph's own text formatting
 * (in black, its colour left out),
 * with the font and size it doesn't set taken from `nearby` (`nearbyFont`), so an answer matches the question above it.
 */
export function setParagraphText(paragraph: Element, text: string, nearby: Element[] = []): void {
  const items = pieces(paragraph)
  const old = items.map((p) => p.text).join('')
  if (old === text) return
  let same = 0
  while (same < old.length && same < text.length && old[same] === text[same]) same++
  let tail = 0
  while (tail < old.length - same && tail < text.length - same && old[old.length - 1 - tail] === text[text.length - 1 - tail]) tail++
  const cutTo = old.length - tail
  const added = text.slice(same, text.length - tail)

  const doc = paragraph.ownerDocument
  const ns = paragraph.namespaceURI
  const name = (local: string) => (paragraph.prefix ? `${paragraph.prefix}:${local}` : local)
  const make = (local: string) => doc.createElementNS(ns, name(local))
  const keepSpaces = (t: Element) => t.setAttributeNS(XML_NS, 'xml:space', 'preserve')
  const textNode = (value: string): Element => {
    const t = make('t')
    t.textContent = value
    keepSpaces(t)
    return t
  }
  /** Letters, tabs and line breaks as the elements of a run. */
  const nodesFor = (value: string): Element[] =>
    value
      .split(/([\n\t])/)
      .filter((part) => part !== '')
      .map((part) => (part === '\n' ? make('br') : part === '\t' ? make('tab') : textNode(part)))
  const insertAfter = (nodes: Element[], after: Element): void => {
    let last: Node = after
    for (const node of nodes) {
      last.parentNode!.insertBefore(node, last.nextSibling)
      last = node
    }
  }

  // Where the new text goes: in place of the first text it replaces; with nothing replaced, after the piece it follows,
  // or before the first piece.
  let at = 0
  let anchor: { piece: Piece; index: number } | null = null
  let replaced: { piece: Piece; index: number } | null = null
  for (const piece of items) {
    if (at < same && same <= at + piece.text.length) anchor = { piece, index: same - at }
    if (!replaced && piece.node.localName === 't' && at <= same && same < at + piece.text.length && same < cutTo) replaced = { piece, index: same - at }
    at += piece.text.length
  }
  anchor = replaced ?? anchor
  if (!anchor && items.length > 0) anchor = { piece: items[0], index: 0 }

  // Take out what's gone.
  at = 0
  for (const piece of items) {
    const from = Math.max(0, same - at)
    const to = Math.min(piece.text.length, cutTo - at)
    at += piece.text.length
    if (to <= from) continue
    if (piece.node.localName === 't') {
      piece.text = piece.text.slice(0, from) + piece.text.slice(to)
      piece.node.textContent = piece.text
      keepSpaces(piece.node)
    } else if (piece !== anchor?.piece) {
      piece.node.parentNode?.removeChild(piece.node)
    } else {
      // The piece the new text goes next to has to stay in place until it's in.
      piece.text = ''
    }
  }

  if (!added) {
    if (anchor && anchor.piece.text === '' && anchor.piece.node.localName !== 't') anchor.piece.node.parentNode?.removeChild(anchor.piece.node)
    return
  }
  if (!anchor) {
    // An empty paragraph: a new run, written the way the paragraph's own text would be.
    const run = make('r')
    const look = kids(paragraph)
      .find((el) => el.localName === 'pPr')
      ?.childNodes
    const rPr = look && Array.from(look).filter(isElement).find((el) => el.localName === 'rPr')
    const copy = rPr ? (rPr.cloneNode(true) as Element) : make('rPr')
    // Marks of tracked changes belong to the paragraph mark, not to new text.
    for (const child of kids(copy)) if (['ins', 'del', 'moveFrom', 'moveTo', 'rPrChange'].includes(child.localName)) copy.removeChild(child)
    // An answer is written in black (automatic), whatever colour the teacher gave the empty line: the Text swatches
    // colour it on purpose.
    for (const child of kids(copy)) if (child.localName === 'color') copy.removeChild(child)
    for (const part of nearby) if (!kids(copy).some((el) => el.localName === part.localName)) copy.appendChild(part.cloneNode(true))
    if (kids(copy).length > 0) run.appendChild(copy)
    for (const node of nodesFor(added)) run.appendChild(node)
    paragraph.appendChild(run)
    return
  }
  const { piece, index } = anchor
  if (piece.node.localName !== 't') {
    const nodes = nodesFor(added)
    if (index === 0) for (const node of nodes) piece.node.parentNode!.insertBefore(node, piece.node)
    else insertAfter(nodes, piece.node)
    if (piece.text === '') piece.node.parentNode?.removeChild(piece.node)
    return
  }
  const before = piece.text.slice(0, index)
  const after = piece.text.slice(index)
  if (!/[\n\t]/.test(added)) {
    piece.node.textContent = before + added + after
    keepSpaces(piece.node)
    return
  }
  piece.node.textContent = before
  keepSpaces(piece.node)
  insertAfter([...nodesFor(added), ...(after ? [textNode(after)] : [])], piece.node)
}

/** A run's own font and size settings (rFonts, sz, szCs), from its rPr. */
const fontParts = (rPr: Element | undefined): Element[] => (rPr ? kids(rPr).filter((el) => ['rFonts', 'sz', 'szCs'].includes(el.localName)) : [])

/**
 * The font and size an answer typed into the empty paragraph `index` takes where the paragraph sets none: those of the
 * nearest text before it (the question it answers). Only font and size, never colour, bold or the like.
 */
export function nearbyFont(paragraphs: Element[], index: number): Element[] {
  for (let i = index - 1; i >= 0; i--) {
    const run = kids(paragraphs[i]).find((el) => el.localName === 'r' && kids(el).some((t) => t.localName === 't' && (t.textContent ?? '').trim() !== ''))
    if (run) return fontParts(kids(run).find((el) => el.localName === 'rPr'))
  }
  return []
}

/**
 * How an answer in the empty paragraph `index` will look in the file: its font name and size in points, from the
 * paragraph's own text settings or else `nearbyFont`. For the screen, so typing looks as the saved file will.
 */
export function answerFont(paragraphs: Element[], index: number): { family?: string; points?: number } {
  const pPr = kids(paragraphs[index]).find((el) => el.localName === 'pPr')
  const own = fontParts(pPr && kids(pPr).find((el) => el.localName === 'rPr'))
  const parts = [...own, ...nearbyFont(paragraphs, index).filter((p) => !own.some((o) => o.localName === p.localName))]
  const attr = (el: Element | undefined, name: string) => el && Array.from(el.attributes).find((a) => a.localName === name)?.value
  const fonts = parts.find((el) => el.localName === 'rFonts')
  const family = attr(fonts, 'ascii') ?? attr(fonts, 'hAnsi')
  const size = Number(attr(parts.find((el) => el.localName === 'sz'), 'val'))
  return { family, points: size > 0 ? size / 2 : undefined }
}

/**
 * Puts an empty bookmark at the start of every paragraph of the page, so the viewer can tell which paragraph on screen
 * is which one in the file. Only for the copy that is shown; the saved file never has them.
 */
export function markParagraphs(doc: Document): number {
  const paragraphs = blockParagraphs(doc)
  paragraphs.forEach((p, i) => {
    const ns = p.namespaceURI
    const name = (local: string) => (p.prefix ? `${p.prefix}:${local}` : local)
    const start = doc.createElementNS(ns, name('bookmarkStart'))
    start.setAttributeNS(ns, name('id'), String(900000 + i))
    start.setAttributeNS(ns, name('name'), paragraphMark(i))
    const end = doc.createElementNS(ns, name('bookmarkEnd'))
    end.setAttributeNS(ns, name('id'), String(900000 + i))
    const first = kids(p)[0]
    const before = first?.localName === 'pPr' ? first.nextSibling : p.firstChild
    p.insertBefore(start, before)
    p.insertBefore(end, before)
  })
  return paragraphs.length
}

/** A name that can start a file name: no \ / : * ? " < > |, no line breaks, at most 60 letters. */
export function cleanOwnerName(name: unknown): string {
  if (typeof name !== 'string') return ''
  return name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
    .replace(/[. ]+$/, '')
}

/** How a stretch of text is made to look: a Word highlight colour (null takes it off) and a text colour (null is the usual one). */
export interface TextLook {
  /** One of Word's highlight names: yellow, green, cyan, magenta. */
  highlight?: string | null
  /** RRGGBB. */
  color?: string | null
}

/** The order Word wants the settings of a run in. */
const RUN_SETTINGS = [
  'rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike', 'outline', 'shadow', 'emboss', 'imprint', 'noProof', 'snapToGrid', 'vanish',
  'webHidden', 'color', 'spacing', 'w', 'kern', 'position', 'sz', 'szCs', 'highlight', 'u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang',
  'eastAsianLayout', 'specVanish', 'oMath'
]

/** Sets one setting of a run (`value` null takes it off), kept in Word's order. */
function setRunSetting(run: Element, local: string, value: string | null): void {
  const ns = run.namespaceURI
  const name = (l: string) => (run.prefix ? `${run.prefix}:${l}` : l)
  let rPr = kids(run).find((el) => el.localName === 'rPr')
  const old = rPr && kids(rPr).find((el) => el.localName === local)
  if (old) rPr!.removeChild(old)
  if (value === null) return
  if (!rPr) {
    rPr = run.ownerDocument.createElementNS(ns, name('rPr'))
    run.insertBefore(rPr, run.firstChild)
  }
  const el = run.ownerDocument.createElementNS(ns, name(local))
  el.setAttributeNS(ns, name('val'), value)
  const place = RUN_SETTINGS.indexOf(local)
  const after = kids(rPr).find((child) => RUN_SETTINGS.indexOf(child.localName) > place)
  rPr.insertBefore(el, after ?? null)
}

/**
 * Gives the letters from `from` to `to` of a paragraph's text (as `paragraphText` counts them) a look. The runs are
 * split at both ends, so text outside stays as it was.
 */
export function setRangeLook(paragraph: Element, from: number, to: number, look: TextLook): void {
  if (to <= from) return
  const keepSpaces = (t: Element) => t.setAttributeNS(XML_NS, 'xml:space', 'preserve')
  /** Makes `offset` the start of a piece: a run of letters it falls inside becomes two. */
  const cutPiece = (offset: number): void => {
    let at = 0
    for (const piece of pieces(paragraph)) {
      const inside = offset - at
      if (inside > 0 && inside < piece.text.length && piece.node.localName === 't') {
        const rest = piece.node.cloneNode(false) as Element
        rest.textContent = piece.text.slice(inside)
        piece.node.textContent = piece.text.slice(0, inside)
        keepSpaces(piece.node)
        keepSpaces(rest)
        piece.node.parentNode!.insertBefore(rest, piece.node.nextSibling)
        return
      }
      at += piece.text.length
    }
  }
  /** Makes the piece starting at `offset` the first of its run: what comes before it stays in a run of its own. */
  const cutRun = (offset: number): void => {
    let at = 0
    for (const piece of pieces(paragraph)) {
      if (at === offset) {
        const run = piece.node.parentNode as Element
        const first = kids(run).find((el) => el.localName !== 'rPr')
        if (first === piece.node) return
        const before = run.cloneNode(false) as Element
        for (const child of Array.from(run.childNodes)) {
          if (child === piece.node) break
          before.appendChild(isElement(child) && child.localName === 'rPr' ? child.cloneNode(true) : child)
        }
        run.parentNode!.insertBefore(before, run)
        return
      }
      at += piece.text.length
    }
  }
  cutPiece(from)
  cutPiece(to)
  cutRun(from)
  cutRun(to)
  const runs = new Set<Element>()
  let at = 0
  for (const piece of pieces(paragraph)) {
    if (at >= from && at < to) runs.add(piece.node.parentNode as Element)
    at += piece.text.length
  }
  for (const run of runs) {
    if (look.highlight !== undefined) setRunSetting(run, 'highlight', look.highlight)
    if (look.color !== undefined) setRunSetting(run, 'color', look.color)
  }
}

/** The bookmark on the line with my name, so saving again changes that line instead of adding another. */
const OWNER_MARK = 'bandicroc_name'

const allElements = (root: Element): Element[] => kids(root).flatMap((el) => [el, ...allElements(el)])

/** One more than the biggest number used by elements called `local` in attribute `attr` (Word wants these ids unique). */
function nextId(doc: Document, local: string, attr: (el: Element) => string | null): number {
  const used = allElements(doc.documentElement)
    .filter((el) => el.localName === local)
    .map((el) => Number(attr(el)))
    .filter((n) => Number.isFinite(n))
  return Math.max(0, ...used) + 1
}

/** Takes out the line with my name written there before (Sign my work off). */
export function removeOwnerLine(doc: Document): void {
  const body = bodyOf(doc)
  if (!body) return
  const ns = body.namespaceURI
  const mark = allElements(body).find((el) => el.localName === 'bookmarkStart' && el.getAttributeNS(ns, 'name') === OWNER_MARK)
  const p = mark?.parentNode as Element | null
  if (p && p.localName === 'p') p.parentNode?.removeChild(p)
}

/** Writes my name as the first line of the page: a new first paragraph, or the one written there before. */
export function setOwnerLine(doc: Document, owner: string): void {
  const body = bodyOf(doc)
  const text = cleanOwnerName(owner)
  if (!body || !text) return
  const ns = body.namespaceURI
  const name = (local: string) => (body.prefix ? `${body.prefix}:${local}` : local)
  const mark = allElements(body).find((el) => el.localName === 'bookmarkStart' && el.getAttributeNS(ns, 'name') === OWNER_MARK)
  if (mark && (mark.parentNode as Element).localName === 'p') return setParagraphText(mark.parentNode as Element, text)
  const id = String(nextId(doc, 'bookmarkStart', (el) => el.getAttributeNS(ns, 'id')))
  const p = doc.createElementNS(ns, name('p'))
  const start = doc.createElementNS(ns, name('bookmarkStart'))
  start.setAttributeNS(ns, name('id'), id)
  start.setAttributeNS(ns, name('name'), OWNER_MARK)
  const end = doc.createElementNS(ns, name('bookmarkEnd'))
  end.setAttributeNS(ns, name('id'), id)
  p.appendChild(start)
  p.appendChild(end)
  body.insertBefore(p, body.firstChild)
  setParagraphText(p, text)
}

/** "Ada Lovelace Worksheet 3.docx" */
export const ownerFileName = (owner: string, file: string): string => `${cleanOwnerName(owner)} ${file}`
