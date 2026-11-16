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

/** A paragraph's text as typed: tabs as \t, line breaks as \n. */
export const paragraphText = (paragraph: Element): string => pieces(paragraph).map((p) => p.text).join('')

/**
 * Changes a paragraph's text to `text`, touching only the part that differs: text before and after it keeps its runs
 * and their formatting. New text typed over old text (an answer over its ____ line) takes that text's formatting; added
 * text takes the formatting of the text it follows. In an empty paragraph it gets the paragraph's own text formatting.
 */
export function setParagraphText(paragraph: Element, text: string): void {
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
    if (rPr) {
      const copy = rPr.cloneNode(true) as Element
      // Marks of tracked changes belong to the paragraph mark, not to new text.
      for (const child of kids(copy)) if (['ins', 'del', 'moveFrom', 'moveTo', 'rPrChange'].includes(child.localName)) copy.removeChild(child)
      run.appendChild(copy)
    }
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

/** "Ada Lovelace Worksheet 3.docx" */
export const ownerFileName = (owner: string, file: string): string => `${cleanOwnerName(owner)} ${file}`
