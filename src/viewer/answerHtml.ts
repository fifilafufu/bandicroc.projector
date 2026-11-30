// An answer sheet's boxes on screen: the model's blocks as HTML for a typable box, and the box (or pasted HTML) read
// back into blocks. Only what the model keeps comes through: text with bold, italic and underline, lists and pictures.
import { fitPicture, type Block, type Run } from '../../shared/answerSheet'

type Look = Omit<Run, 'text'>

const escapeHtml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const runHtml = (run: Run): string => {
  let html = escapeHtml(run.text).replace(/\n/g, '<br>')
  if (run.u) html = `<u>${html}</u>`
  if (run.i) html = `<i>${html}</i>`
  if (run.b) html = `<b>${html}</b>`
  return html
}

export const pictureHtml = (block: Extract<Block, { kind: 'img' }>): string => {
  const { width, height } = fitPicture(block.width, block.height)
  return `<img src="data:image/${block.type};base64,${block.data}" width="${width}" height="${height}" alt="">`
}

/** The blocks as HTML for a box: paragraphs, lists (one list per run of items) and pictures on lines of their own. */
export function blocksToHtml(blocks: Block[]): string {
  let html = ''
  let open: 'bullet' | 'number' | null = null
  const close = () => {
    if (open) html += open === 'bullet' ? '</ul>' : '</ol>'
    open = null
  }
  for (const block of blocks) {
    if (block.kind === 'img') {
      close()
      html += `<p>${pictureHtml(block)}</p>`
      continue
    }
    const inner = block.runs.map(runHtml).join('')
    // A line ending in a line break needs one more for the browser to show the empty line.
    const text = (inner === '' ? '<br>' : inner) + (inner.endsWith('<br>') ? '<br>' : '')
    if (block.list) {
      if (open !== block.list) {
        close()
        open = block.list
        html += open === 'bullet' ? '<ul>' : '<ol>'
      }
      html += `<li>${text}</li>`
    } else {
      close()
      html += `<p>${text}</p>`
    }
  }
  close()
  return html
}

const BLOCK_TAGS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'MAIN', 'ASIDE', 'NAV', 'FIGURE', 'FIGCAPTION', 'TABLE', 'TBODY', 'THEAD', 'TFOOT', 'TR', 'DL', 'DT', 'DD', 'ADDRESS', 'HR', 'CENTER'])
const SKIPPED_TAGS = new Set(['SCRIPT', 'STYLE', 'HEAD', 'META', 'TITLE', 'NOSCRIPT', 'TEMPLATE', 'LINK', 'svg', 'SVG', 'CANVAS', 'VIDEO', 'AUDIO', 'IFRAME', 'OBJECT', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'])

/** What reading found that it couldn't keep: pictures that aren't in the clipboard itself (they are on the website). */
export interface ReadNote {
  leftOutPictures: number
}

/**
 * Reads a box (or pasted HTML) into blocks. `pasted`: HTML from elsewhere, so its spaces and line ends are collapsed as
 * a browser shows them, and its empty lines are left out; a box of the app's own keeps them as typed.
 */
export function htmlToBlocks(root: Node, pasted: boolean, note: ReadNote = { leftOutPictures: 0 }): Block[] {
  const out: Block[] = []
  let runs: Run[] = []
  let list: 'bullet' | 'number' | undefined
  let sawSomething = false

  const add = (text: string, look: Look) => {
    if (text === '') return
    const last = runs[runs.length - 1]
    if (last && !!last.b === !!look.b && !!last.i === !!look.i && !!last.u === !!look.u) last.text += text
    else runs.push({ text, ...(look.b ? { b: true } : {}), ...(look.i ? { i: true } : {}), ...(look.u ? { u: true } : {}) })
  }
  const flush = (keepEmpty: boolean) => {
    // The line break a browser leaves at the end of a line isn't text.
    const last = runs[runs.length - 1]
    if (last?.text.endsWith('\n')) {
      last.text = last.text.slice(0, -1)
      if (last.text === '') runs.pop()
    }
    if (pasted) {
      // Spaces at the start and end of a line don't show in a browser.
      while (runs.length && runs[0].text.trimStart() === '') runs.shift()
      if (runs.length) runs[0].text = runs[0].text.trimStart()
      while (runs.length && runs[runs.length - 1].text.trimEnd() === '') runs.pop()
      if (runs.length) runs[runs.length - 1].text = runs[runs.length - 1].text.trimEnd()
    }
    const empty = runs.length === 0
    if (!empty || (keepEmpty && !pasted)) out.push({ kind: 'p', runs, ...(list ? { list } : {}) })
    runs = []
    sawSomething = false
  }

  const lookOf = (el: HTMLElement, look: Look): Look => {
    const next = { ...look }
    const tag = el.tagName
    if (tag === 'B' || tag === 'STRONG') next.b = true
    if (tag === 'I' || tag === 'EM') next.i = true
    if (tag === 'U' || tag === 'INS') next.u = true
    const style = el.style
    if (style) {
      const weight = style.fontWeight
      if (weight === 'bold' || weight === 'bolder' || Number(weight) >= 600) next.b = true
      else if (weight === 'normal' || (Number(weight) > 0 && Number(weight) < 600)) next.b = false
      if (style.fontStyle === 'italic' || style.fontStyle === 'oblique') next.i = true
      else if (style.fontStyle === 'normal') next.i = false
      if ((style.textDecorationLine || style.textDecoration || '').includes('underline')) next.u = true
    }
    return next
  }

  const walk = (node: Node, look: Look, listType: 'bullet' | 'number' | undefined, pre: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      let text = (node as Text).data.replace(/ /g, ' ')
      if (pasted && !pre) text = text.replace(/[\t\n\r ]+/g, ' ')
      // Collapsed spaces between two blocks of a page are nothing.
      if (pasted && text === ' ' && runs.length === 0) return
      add(text, look)
      sawSomething = true
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return
    const el = node as HTMLElement
    const tag = el.tagName ?? ''
    if (SKIPPED_TAGS.has(tag)) return
    if (tag === 'BR') {
      add('\n', look)
      return
    }
    if (tag === 'IMG') {
      const img = el as HTMLImageElement
      const src = img.getAttribute('src') ?? ''
      const m = /^data:image\/(png|jpe?g);base64,(.+)$/i.exec(src)
      if (!m) {
        note.leftOutPictures++
        return
      }
      if (runs.length) flush(false)
      const width = Number(img.getAttribute('width')) || img.naturalWidth || 200
      const height = Number(img.getAttribute('height')) || img.naturalHeight || 150
      out.push({ kind: 'img', type: m[1].toLowerCase() === 'png' ? 'png' : 'jpeg', data: m[2], width, height })
      return
    }
    if (tag === 'UL' || tag === 'OL') {
      if (runs.length) flush(false)
      for (const child of Array.from(el.childNodes)) walk(child, look, tag === 'UL' ? 'bullet' : 'number', pre)
      return
    }
    if (tag === 'LI') {
      if (runs.length) flush(false)
      const before = list
      list = listType ?? 'bullet'
      for (const child of Array.from(el.childNodes)) walk(child, lookOf(el, look), listType, pre)
      flush(true)
      list = before
      return
    }
    if (tag === 'TD' || tag === 'TH') {
      for (const child of Array.from(el.childNodes)) walk(child, lookOf(el, look), listType, pre)
      add('\t', look)
      return
    }
    const block = BLOCK_TAGS.has(tag)
    if (block && (runs.length || sawSomething)) flush(false)
    const startCount = out.length
    const inner = tag === 'PRE' || pre
    for (const child of Array.from(el.childNodes)) walk(child, block ? lookOf(el, look) : lookOf(el, look), listType, inner)
    if (block) {
      if (tag === 'TR' && runs.length) {
        const last = runs[runs.length - 1]
        if (last.text.endsWith('\t')) last.text = last.text.slice(0, -1)
      }
      // An empty block of the app's own box is an empty line; with a picture in it, it already made its block.
      flush(out.length === startCount)
    }
  }

  for (const child of Array.from(root.childNodes)) walk(child, {}, undefined, false)
  if (runs.length) flush(false)
  return out
}

/** A picture's bytes as a block: PNG and JPG kept as they are, other kinds turned into PNG. */
export async function pictureBlock(blob: Blob): Promise<Extract<Block, { kind: 'img' }> | null> {
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const width = img.naturalWidth
    const height = img.naturalHeight
    if (!width || !height) return null
    if (blob.type === 'image/png' || blob.type === 'image/jpeg') {
      const bytes = new Uint8Array(await blob.arrayBuffer())
      return { kind: 'img', type: blob.type === 'image/png' ? 'png' : 'jpeg', data: toBase64(bytes), width, height }
    }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')!.drawImage(img, 0, 0)
    const data = canvas.toDataURL('image/png').split(',')[1]
    return { kind: 'img', type: 'png', data, width, height }
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}
