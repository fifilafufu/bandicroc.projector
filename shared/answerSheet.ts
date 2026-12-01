// Answer sheets: a Word file the app makes and keeps in "Answer sheets" in the app folder. The app keeps its own simple
// model (numbered parts, each a pasted question and an answer; paragraphs with bold, italic, underline and lists, and
// pictures) and writes the whole file from it on every save. Reading takes back what the app wrote; formatting added
// in Word comes back as this model allows (bold, italic, underline, lists, pictures), the rest is simplified.
import JSZip from 'jszip'

/** The folder in the app folder that answer sheets go to. */
export const ANSWER_SHEETS_FOLDER = 'Answer sheets'

/** The name a new answer sheet gets: "Answers", then "Answers 2" and up. */
export const ANSWER_SHEET_BASE = 'Answers'

export interface Run {
  text: string
  b?: boolean
  i?: boolean
  u?: boolean
}

export type Block =
  | { kind: 'p'; runs: Run[]; list?: 'bullet' | 'number' }
  /** A picture: its bytes as base64, and its size on the page in CSS pixels (96 per inch). */
  | { kind: 'img'; data: string; type: 'png' | 'jpeg'; width: number; height: number }

export interface Part {
  /** The question as pasted from the website: in a grey box under the "Question N" heading. */
  question: Block[]
  /** My answer under it. */
  answer: Block[]
}

/** The word each part's heading starts with: "Question 1", or in Polish "Zadanie 1". */
export type PartWord = 'Question' | 'Zadanie'
export const PART_WORDS: PartWord[] = ['Question', 'Zadanie']
export const cleanPartWord = (word: unknown): PartWord => (word === 'Zadanie' ? 'Zadanie' : 'Question')

export interface Sheet {
  parts: Part[]
  /** The headings' word, kept in the file itself (read back from its first heading); Question when left out. */
  word?: PartWord
}

/** A sheet with one empty question, as New answer sheet makes it, its headings in `word`. */
export const emptySheet = (word: PartWord = 'Question'): Sheet => ({ parts: [{ question: [], answer: [] }], ...(word === 'Zadanie' ? { word } : {}) })

/** "Answers.docx", or "Answers 2.docx" and up when that name is taken (any case). */
export function newSheetName(taken: string[]): string {
  const used = new Set(taken.map((n) => n.toLowerCase()))
  if (!used.has(`${ANSWER_SHEET_BASE}.docx`.toLowerCase())) return `${ANSWER_SHEET_BASE}.docx`
  let n = 2
  while (used.has(`${ANSWER_SHEET_BASE} ${n}.docx`.toLowerCase())) n++
  return `${ANSWER_SHEET_BASE} ${n}.docx`
}

/** The widest a picture is on the page: an A4 page's width between its margins (6.27 in). */
export const PAGE_TEXT_WIDTH = 602

/** A picture's size on the page: its own, made smaller to fit the page's width. */
export function fitPicture(width: number, height: number): { width: number; height: number } {
  const w = Math.max(1, Math.round(width))
  const h = Math.max(1, Math.round(height))
  if (w <= PAGE_TEXT_WIDTH) return { width: w, height: h }
  return { width: PAGE_TEXT_WIDTH, height: Math.max(1, Math.round((h * PAGE_TEXT_WIDTH) / w)) }
}

// Writing ---------------------------------------------------------------------------------------------------------

const NS = {
  w: 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  wp: 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing',
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
  pic: 'http://schemas.openxmlformats.org/drawingml/2006/picture'
}
const DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const EMU = 9525

/** Text safe inside XML; letters XML can't hold at all are left out. */
const esc = (text: string): string =>
  text
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

/** The bookmark on the line with my name (as `setOwnerLine` in shared/docx.ts uses it). */
export const OWNER_MARK = 'bandicroc_name'

export const STYLE = { question: 'BPQuestion', ask: 'BPAsk', answer: 'BPAnswer', owner: 'BPName' } as const

const STYLES_XML = `${DECL}<w:styles xmlns:w="${NS.w}">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-GB"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="${STYLE.question}"><w:name w:val="Answer sheet question"/><w:basedOn w:val="Normal"/><w:next w:val="${STYLE.ask}"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="${STYLE.ask}"><w:name w:val="Answer sheet pasted question"/><w:basedOn w:val="Normal"/><w:next w:val="${STYLE.answer}"/><w:qFormat/><w:pPr><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="BFBFBF"/><w:left w:val="single" w:sz="4" w:space="4" w:color="BFBFBF"/><w:bottom w:val="single" w:sz="4" w:space="4" w:color="BFBFBF"/><w:right w:val="single" w:sz="4" w:space="4" w:color="BFBFBF"/></w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/><w:spacing w:after="0"/><w:ind w:left="96" w:right="96"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="${STYLE.answer}"><w:name w:val="Answer sheet answer"/><w:basedOn w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="${STYLE.owner}"><w:name w:val="Answer sheet name"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:bCs/></w:rPr></w:style>
</w:styles>`

const NUMBERING_HEAD = `<w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="2"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum>`

const SETTINGS_XML = `${DECL}<w:settings xmlns:w="${NS.w}"><w:defaultTabStop w:val="720"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`

const runXml = (run: Run): string => {
  const props = `${run.b ? '<w:b/><w:bCs/>' : ''}${run.i ? '<w:i/><w:iCs/>' : ''}${run.u ? '<w:u w:val="single"/>' : ''}`
  const body = run.text
    .split(/([\n\t])/)
    .filter((p) => p !== '')
    .map((p) => (p === '\n' ? '<w:br/>' : p === '\t' ? '<w:tab/>' : `<w:t xml:space="preserve">${esc(p)}</w:t>`))
    .join('')
  return body ? `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}${body}</w:r>` : ''
}

/**
 * The Word file for a sheet. `owner`: my name as the sheet's first line (Sign my work), or empty for none.
 */
export async function writeSheet(sheet: Sheet, owner = ''): Promise<Uint8Array> {
  const zip = new JSZip()
  const media: { name: string; data: string; id: string }[] = []
  /** Numbered lists: each its own number, so it starts at 1. */
  const numbers: number[] = []
  let docId = 0

  const pXml = (style: string, inner: string, num?: number): string =>
    `<w:p><w:pPr><w:pStyle w:val="${style}"/>${num ? `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${num}"/></w:numPr>` : ''}</w:pPr>${inner}</w:p>`

  const imgXml = (block: Extract<Block, { kind: 'img' }>): string => {
    const n = media.length + 1
    const name = `image${n}.${block.type === 'png' ? 'png' : 'jpeg'}`
    const id = `rIdImg${n}`
    media.push({ name, data: block.data, id })
    const { width, height } = fitPicture(block.width, block.height)
    const cx = width * EMU
    const cy = height * EMU
    docId++
    return (
      `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${docId}" name="Picture ${docId}"/>` +
      `<a:graphic xmlns:a="${NS.a}"><a:graphicData uri="${NS.pic}"><pic:pic xmlns:pic="${NS.pic}"><pic:nvPicPr><pic:cNvPr id="${docId}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr>` +
      `<pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`
    )
  }

  const blocksXml = (blocks: Block[], style: string): string => {
    // An empty box is still one paragraph, so the place to type stays in Word.
    if (blocks.length === 0) return pXml(style, '')
    let out = ''
    let numbered: number | undefined
    for (const block of blocks) {
      if (block.kind === 'img') {
        numbered = undefined
        out += pXml(style, imgXml(block))
        continue
      }
      let num: number | undefined
      if (block.list === 'bullet') num = 1
      if (block.list === 'number') {
        if (numbered === undefined) {
          numbered = 2 + numbers.length
          numbers.push(numbered)
        }
        num = numbered
      } else numbered = undefined
      out += pXml(style, block.runs.map(runXml).join(''), num)
    }
    return out
  }

  let body = ''
  const name = owner.trim()
  if (name) body += `<w:p><w:pPr><w:pStyle w:val="${STYLE.owner}"/></w:pPr><w:bookmarkStart w:id="1" w:name="${OWNER_MARK}"/><w:bookmarkEnd w:id="1"/>${runXml({ text: name })}</w:p>`
  sheet.parts.forEach((part, i) => {
    body += pXml(STYLE.question, runXml({ text: `${sheet.word ?? 'Question'} ${i + 1}` }))
    body += blocksXml(part.question, STYLE.ask)
    body += blocksXml(part.answer, STYLE.answer)
  })
  body += '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>'

  const documentXml = `${DECL}<w:document xmlns:w="${NS.w}" xmlns:r="${NS.r}" xmlns:wp="${NS.wp}"><w:body>${body}</w:body></w:document>`
  const numberingXml = `${DECL}<w:numbering xmlns:w="${NS.w}">${NUMBERING_HEAD}<w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num>${numbers
    .map((n) => `<w:num w:numId="${n}"><w:abstractNumId w:val="2"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`)
    .join('')}</w:numbering>`
  const rel = (id: string, type: string, target: string) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`

  zip.file(
    '[Content_Types].xml',
    `${DECL}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>` +
      `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>`
  )
  zip.file('_rels/.rels', `${DECL}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel('rId1', 'officeDocument', 'word/document.xml')}</Relationships>`)
  zip.file(
    'word/_rels/document.xml.rels',
    `${DECL}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel('rIdStyles', 'styles', 'styles.xml')}${rel('rIdNumbering', 'numbering', 'numbering.xml')}${rel('rIdSettings', 'settings', 'settings.xml')}${media.map((m) => rel(m.id, 'image', `media/${m.name}`)).join('')}</Relationships>`
  )
  zip.file('word/document.xml', documentXml)
  zip.file('word/styles.xml', STYLES_XML)
  zip.file('word/numbering.xml', numberingXml)
  zip.file('word/settings.xml', SETTINGS_XML)
  for (const m of media) zip.file(`word/media/${m.name}`, m.data, { base64: true })
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}

// Reading ---------------------------------------------------------------------------------------------------------

const isEl = (n: Node): n is Element => n.nodeType === 1
const kidsOf = (el: Element): Element[] => Array.from(el.childNodes).filter(isEl)
const attr = (el: Element | undefined, name: string): string | null => {
  if (!el) return null
  const a = Array.from(el.attributes).find((x) => x.localName === name)
  return a ? a.value : null
}
/** A w:b, w:i or w:u that is on (no val, or a val that isn't off). */
const isOn = (el: Element | undefined): boolean => !!el && !['0', 'false', 'off', 'none'].includes((attr(el, 'val') ?? '').toLowerCase())

/** Every element under `root` called `local`, in document order. */
const allNamed = (root: Element, local: string): Element[] => {
  const out: Element[] = []
  const walk = (el: Element) => {
    for (const k of kidsOf(el)) {
      if (k.localName === local) out.push(k)
      walk(k)
    }
  }
  walk(root)
  return out
}

/** Reads a sheet back from its Word file. `parse` turns XML text into a DOM (the browser's DOMParser, or xmldom in tests). */
export async function readSheet(bytes: Uint8Array, parse: (xml: string) => Document): Promise<Sheet> {
  const zip = await JSZip.loadAsync(bytes)
  const docPart = zip.file('word/document.xml')
  if (!docPart) throw new Error('Not a Word file')
  const doc = parse(await docPart.async('string'))
  const relsText = await zip.file('word/_rels/document.xml.rels')?.async('string')
  const rels = new Map<string, string>()
  if (relsText) for (const r of allNamed(parse(relsText).documentElement, 'Relationship')) rels.set(attr(r, 'Id') ?? '', attr(r, 'Target') ?? '')
  // Which numbered lists are bullets.
  const bullets = new Set<string>()
  const numText = await zip.file('word/numbering.xml')?.async('string')
  if (numText) {
    const root = parse(numText).documentElement
    const abstractBullets = new Set(
      allNamed(root, 'abstractNum')
        .filter((a) => {
          const lvl = kidsOf(a).find((l) => l.localName === 'lvl' && (attr(l, 'ilvl') ?? '0') === '0')
          return attr(lvl && kidsOf(lvl).find((k) => k.localName === 'numFmt'), 'val') === 'bullet'
        })
        .map((a) => attr(a, 'abstractNumId'))
    )
    for (const num of allNamed(root, 'num')) {
      const abs = attr(kidsOf(num).find((k) => k.localName === 'abstractNumId'), 'val')
      if (abstractBullets.has(abs)) bullets.add(attr(num, 'numId') ?? '')
    }
  }

  const pictures = new Map<string, { data: string; type: 'png' | 'jpeg' } | null>()
  async function picture(id: string): Promise<{ data: string; type: 'png' | 'jpeg' } | null> {
    if (pictures.has(id)) return pictures.get(id)!
    const target = rels.get(id)
    const path = target ? (target.startsWith('/') ? target.slice(1) : `word/${target}`).replace(/\/\.\//g, '/') : ''
    const file = path ? zip.file(path) : null
    const ext = path.toLowerCase().split('.').pop()
    const type = ext === 'png' ? 'png' : ext === 'jpg' || ext === 'jpeg' ? 'jpeg' : null
    const found = file && type ? { data: await file.async('base64'), type: type as 'png' | 'jpeg' } : null
    pictures.set(id, found)
    return found
  }

  const body = kidsOf(doc.documentElement).find((el) => el.localName === 'body')
  const sheet: Sheet = { parts: [] }
  if (!body) return emptySheet()
  // The page's paragraphs in order, also those in tables; text boxes left out.
  const paragraphs: Element[] = []
  const walk = (el: Element) => {
    for (const k of kidsOf(el)) {
      if (k.localName === 'p') paragraphs.push(k)
      else if (!['sectPr'].includes(k.localName)) walk(k)
    }
  }
  walk(body)

  const current = (): Part => {
    if (sheet.parts.length === 0) sheet.parts.push({ question: [], answer: [] })
    return sheet.parts[sheet.parts.length - 1]
  }

  for (const p of paragraphs) {
    if (allNamed(p, 'bookmarkStart').some((b) => attr(b, 'name') === OWNER_MARK)) continue
    const pPr = kidsOf(p).find((k) => k.localName === 'pPr')
    const style = attr(pPr && kidsOf(pPr).find((k) => k.localName === 'pStyle'), 'val') ?? ''
    if (style === STYLE.question) {
      // The first heading says which word the sheet uses.
      if (sheet.parts.length === 0 && /^\s*zadanie(\s|\d|$)/i.test(p.textContent ?? '')) sheet.word = 'Zadanie'
      sheet.parts.push({ question: [], answer: [] })
      continue
    }
    const numPr = pPr && kidsOf(pPr).find((k) => k.localName === 'numPr')
    const numId = attr(numPr && kidsOf(numPr).find((k) => k.localName === 'numId'), 'val')
    const list = numPr && numId && numId !== '0' ? (bullets.has(numId) ? 'bullet' : 'number') : undefined
    const into = style === STYLE.ask ? current().question : current().answer

    // The paragraph's text, split where a picture sits.
    let runs: Run[] = []
    const blocks: Block[] = []
    const flush = (force: boolean) => {
      if (runs.length > 0 || force) blocks.push({ kind: 'p', runs, ...(list ? { list } : {}) })
      runs = []
    }
    const add = (text: string, look: Omit<Run, 'text'>) => {
      const last = runs[runs.length - 1]
      if (last && !!last.b === !!look.b && !!last.i === !!look.i && !!last.u === !!look.u) last.text += text
      else runs.push({ text, ...(look.b ? { b: true } : {}), ...(look.i ? { i: true } : {}), ...(look.u ? { u: true } : {}) })
    }
    let pictured = false
    const readRun = async (r: Element) => {
      const rPr = kidsOf(r).find((k) => k.localName === 'rPr')
      const has = (n: string) => rPr && kidsOf(rPr).find((k) => k.localName === n)
      const look = { b: isOn(has('b')), i: isOn(has('i')), u: isOn(has('u')) }
      for (const k of kidsOf(r)) {
        if (k.localName === 't') add(k.textContent ?? '', look)
        else if (k.localName === 'tab') add('\t', look)
        else if (k.localName === 'br' && !['page', 'column'].includes(attr(k, 'type') ?? '')) add('\n', look)
        else if (k.localName === 'drawing' || k.localName === 'pict' || k.localName === 'AlternateContent') {
          const blip = allNamed(k, 'blip')[0] ?? allNamed(k, 'imagedata')[0]
          const id = attr(blip, 'embed') ?? attr(blip, 'id')
          const found = id ? await picture(id) : null
          if (!found) continue
          const extent = allNamed(k, 'extent')[0]
          const width = Math.round(Number(attr(extent, 'cx')) / EMU) || 200
          const height = Math.round(Number(attr(extent, 'cy')) / EMU) || 150
          flush(false)
          blocks.push({ kind: 'img', ...found, width, height })
          pictured = true
        }
      }
    }
    const readInline = async (el: Element) => {
      for (const k of kidsOf(el)) {
        if (k.localName === 'r') await readRun(k)
        else if (['hyperlink', 'ins', 'smartTag', 'sdt', 'sdtContent', 'fldSimple', 'customXml'].includes(k.localName)) await readInline(k)
      }
    }
    await readInline(p)
    flush(!pictured)
    into.push(...blocks)
  }
  if (sheet.parts.length === 0) return emptySheet()
  // The one empty paragraph written for an empty box is no text.
  for (const part of sheet.parts)
    for (const key of ['question', 'answer'] as const) if (part[key].length === 1 && isEmptyBlock(part[key][0])) part[key] = []
  return sheet
}

export const isEmptyBlock = (block: Block): boolean => block.kind === 'p' && !block.list && block.runs.every((r) => r.text === '')
