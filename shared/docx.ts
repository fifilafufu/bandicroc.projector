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

const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const WP_NS = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing'
const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main'
const PIC_NS = 'http://schemas.openxmlformats.org/drawingml/2006/picture'
/** Pixels (96 to the inch) in Word's own unit. */
const EMU = 9525

/** Adds a picture of the document to its list of linked parts (`word/_rels/document.xml.rels`); gives its id. */
export function addImageRelationship(rels: Document, target: string): string {
  const root = rels.documentElement
  const used = new Set(kids(root).map((el) => el.getAttribute('Id')))
  let n = 1
  while (used.has(`rIdBp${n}`)) n++
  const rel = rels.createElementNS(root.namespaceURI, 'Relationship')
  rel.setAttribute('Id', `rIdBp${n}`)
  rel.setAttribute('Type', `${REL_NS}/image`)
  rel.setAttribute('Target', target)
  root.appendChild(rel)
  return `rIdBp${n}`
}

/** Makes sure the file says what a .png is (`[Content_Types].xml`). */
export function ensurePngType(types: Document): void {
  const root = types.documentElement
  if (kids(root).some((el) => el.localName === 'Default' && el.getAttribute('Extension')?.toLowerCase() === 'png')) return
  const png = types.createElementNS(root.namespaceURI, 'Default')
  png.setAttribute('Extension', 'png')
  png.setAttribute('ContentType', 'image/png')
  root.insertBefore(png, root.firstChild)
}

/** Puts a picture at the end of a paragraph, in line with its text. `relId` is its id from `addImageRelationship`. */
export function addInlinePicture(paragraph: Element, relId: string, width: number, height: number): void {
  const doc = paragraph.ownerDocument
  const ns = paragraph.namespaceURI
  const name = (local: string) => (paragraph.prefix ? `${paragraph.prefix}:${local}` : local)
  const id = String(nextId(doc, 'docPr', (el) => el.getAttribute('id')))
  const [cx, cy] = [String(Math.round(width * EMU)), String(Math.round(height * EMU))]
  const make = (space: string | null, qualified: string, attrs: Record<string, string> = {}, children: Element[] = []): Element => {
    const el = doc.createElementNS(space, qualified)
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value)
    for (const child of children) el.appendChild(child)
    return el
  }
  const blip = make(A_NS, 'a:blip')
  blip.setAttributeNS(REL_NS, 'r:embed', relId)
  const pic = make(PIC_NS, 'pic:pic', {}, [
    make(PIC_NS, 'pic:nvPicPr', {}, [make(PIC_NS, 'pic:cNvPr', { id, name: `Drawing ${id}` }), make(PIC_NS, 'pic:cNvPicPr')]),
    make(PIC_NS, 'pic:blipFill', {}, [blip, make(A_NS, 'a:stretch', {}, [make(A_NS, 'a:fillRect')])]),
    make(PIC_NS, 'pic:spPr', {}, [make(A_NS, 'a:xfrm', {}, [make(A_NS, 'a:off', { x: '0', y: '0' }), make(A_NS, 'a:ext', { cx, cy })]), make(A_NS, 'a:prstGeom', { prst: 'rect' }, [make(A_NS, 'a:avLst')])])
  ])
  const inline = make(WP_NS, 'wp:inline', { distT: '0', distB: '0', distL: '0', distR: '0' }, [
    make(WP_NS, 'wp:extent', { cx, cy }),
    make(WP_NS, 'wp:docPr', { id, name: `Drawing ${id}` }),
    make(A_NS, 'a:graphic', {}, [make(A_NS, 'a:graphicData', { uri: PIC_NS }, [pic])])
  ])
  paragraph.appendChild(make(ns, name('r'), {}, [make(ns, name('drawing'), {}, [inline])]))
}

/** "Ada Lovelace Worksheet 3.docx" */
export const ownerFileName = (owner: string, file: string): string => `${cleanOwnerName(owner)} ${file}`
