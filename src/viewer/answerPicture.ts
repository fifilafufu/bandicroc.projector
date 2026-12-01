// An answer as a picture: one part of an answer sheet (its heading, question and answer) drawn on a white page as wide
// as the sheet's text, at twice the size so it stays sharp, as a PNG.
import { PAGE_TEXT_WIDTH, type Part, type PartWord } from '../../shared/answerSheet'
import { blocksToHtml } from './answerHtml'

/** The room around the part on the picture. */
const PAD = 24
const SCALE = 2

// The look of the page (as in components.css), written out because the picture is drawn apart from the app's styles.
const CSS = `
.as-shot{box-sizing:border-box;width:${PAGE_TEXT_WIDTH + 2 * PAD}px;padding:${PAD}px;background:#fff;color:#000;font-family:Calibri,Carlito,'Segoe UI',sans-serif;font-size:11pt;line-height:1.32;white-space:normal}
.as-shot *{box-sizing:border-box}
.as-shot .shot-owner{margin:0 0 8pt;font-weight:700}
.as-shot h3{margin:0 0 6pt;font-size:14pt;font-weight:700}
.as-shot .shot-box{white-space:pre-wrap;overflow-wrap:anywhere}
.as-shot .shot-box p{margin:0 0 6pt}
.as-shot .shot-box ul,.as-shot .shot-box ol{margin:0 0 6pt;padding-left:.5in}
.as-shot .shot-box img{max-width:100%;height:auto;vertical-align:top}
.as-shot .shot-ask{background:#f2f2f2;border:1px solid #bfbfbf;padding:4px 6px;margin-bottom:8pt}
.as-shot .shot-ask > :last-child,.as-shot .shot-answer > :last-child{margin-bottom:0}
`

const escapeHtml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** The part `n` (1 for Question 1) as PNG bytes. `owner`: my name on top (Sign my work), or empty. `word`: the heading's word. */
export async function partPicture(part: Part, n: number, owner: string, word: PartWord = 'Question'): Promise<Uint8Array> {
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:-100000px;top:0;pointer-events:none'
  host.innerHTML =
    `<div class="as-shot"><style>${CSS}</style>` +
    (owner ? `<p class="shot-owner">${escapeHtml(owner)}</p>` : '') +
    `<h3>${word} ${n}</h3>` +
    (part.question.length ? `<div class="shot-box shot-ask">${blocksToHtml(part.question)}</div>` : '') +
    (part.answer.length ? `<div class="shot-box shot-answer">${blocksToHtml(part.answer)}</div>` : '') +
    '</div>'
  document.body.appendChild(host)
  try {
    const shot = host.firstElementChild as HTMLElement
    await Promise.all(Array.from(shot.querySelectorAll('img')).map((img) => img.decode().catch(() => undefined)))
    const width = Math.ceil(shot.offsetWidth)
    const height = Math.ceil(shot.offsetHeight)
    const xhtml = new XMLSerializer().serializeToString(shot)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * SCALE}" height="${height * SCALE}" viewBox="0 0 ${width} ${height}"><foreignObject x="0" y="0" width="${width}" height="${height}">${xhtml}</foreignObject></svg>`
    const img = new Image()
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = width * SCALE
    canvas.height = height * SCALE
    const g = canvas.getContext('2d')!
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, canvas.width, canvas.height)
    g.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('The picture couldn’t be drawn.')
    return new Uint8Array(await blob.arrayBuffer())
  } finally {
    host.remove()
  }
}
