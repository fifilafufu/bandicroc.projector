import { useCallback, useEffect, useRef, useState } from 'react'
import { cleanOwnerName, ownerFileName, paragraphMark } from '../../shared/docx'
import type { ShortcutId } from '../../shared/shortcuts'
import type { FileEntry } from '../../shared/types'
import type { LeaveGuard } from '../annotate/useSaveCopy'
import { pressed, tip } from '../app/shortcuts'
import { Dialog } from '../components/Dialog'
import { MinusIcon, PlusIcon } from '../components/icons'
import { Toast, useToast } from '../components/Toast'
import { useIdle } from './useIdle'
import { applyLook, hasMarks, HIGHLIGHTS, INKS, looksOf } from './fillTools'
import { forViewing, sameLetters, shownText, withAnswers, type Answer } from './worksheet'
import { ZOOM_STEP } from './zoom'
import { deleteLine, fitBox, hasRoomForLine, isDeleted, isFixed, isSpare, isUsedUp, lineBeside, sizeSpare, splitBox } from './answerRoom'
import { wordColors } from './docColors'
import { DoneAtEnd, useScrollResume, type Resume } from './resume'
import type { DocColors } from '../../shared/docTheme'
import { errorText } from '../app/errorText'
import { usePane } from '../app/pane'

const IDLE_MS = 2000
const MIN_ZOOM = 0.5
const MAX_ZOOM = 3

/** The space left and right of a page (the docx-wrapper padding in the styles), kept when fitting. */
const PAGE_MARGIN = 24

const clamp = (zoom: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))

/** A paragraph that can be typed in: where it is on screen and in the file, and its text when last saved. */
interface Spot {
  index: number
  el: HTMLElement
  /** As the file has it (tabs as \t). */
  inFile: string
  /** As the screen had it. */
  shown: string
}

interface Props {
  file: FileEntry
  /** Open the filled-in copy instead of the original. */
  notes: boolean
  /** Open ready to type in (on my copy, when there is one). */
  startFilling?: boolean
  leaveGuard: React.RefObject<LeaveGuard | null>
  ownerName: string
  onOwnerName: (name: string) => Promise<unknown>
  /** Sign my work: my name in the copy's file name and as its first line. Off: nowhere. */
  signWork: boolean
  /** Answer boxes grow with each new line; off, a new line uses up an empty line under the box. */
  grows: boolean
  onGrowsChange: (grows: boolean) => void
  /** Theme follows the document: the file's colours, read once it is laid out. */
  onColors?: (colors: DocColors | null) => void
  /** Reopening at the same place, and Done at the end. */
  resume?: Resume
}

/** What a paragraph says now. A line break the browser leaves at the end of a typed-in paragraph isn't text. */
function textNow(spot: Spot): string {
  const text = shownText(spot.el)
  return text.endsWith('\n') && !spot.shown.endsWith('\n') ? text.slice(0, -1) : text
}

/** The paragraph's new text for the file: what was typed, with the untouched text around it kept as the file has it. */
function answerOf(spot: Spot, now: string): string {
  const [a, b] = [sameLetters(spot.shown), sameLetters(now)]
  let same = 0
  while (same < a.length && same < b.length && a[same] === b[same]) same++
  let tail = 0
  while (tail < a.length - same && tail < b.length - same && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++
  return spot.inFile.slice(0, same) + now.slice(same, now.length - tail) + spot.inFile.slice(spot.inFile.length - tail)
}

/**
 * A picture placed in front of or behind the text (Word's "wrapNone") floats over the lines under it, as in Word.
 * docx-preview draws it as a 0×0 inline box with the picture spilling out, but that box still sits on the text's
 * baseline, so its line grows to the picture's height and the empty lines under it come on top. Lined up at the top,
 * the box takes no room. The empty lines under it are its room, as the teacher left them in Word; where they come out
 * shorter on screen (another font, other line heights), the text after them gets more room above it, so it starts
 * under the picture. Only the screen changes, never the file.
 */
function floatPictures(pages: HTMLElement): void {
  const isEmpty = (el: Element | null): el is HTMLElement =>
    el instanceof HTMLElement && el.tagName === 'P' && (el.textContent ?? '').trim() === '' && !el.querySelector('img, svg')
  for (const el of pages.querySelectorAll<HTMLElement>('article div')) {
    const picture = el.querySelector<HTMLElement>('img, svg')
    if (el.style.width !== '0px' || el.style.height !== '0px' || el.style.position !== 'relative' || !picture) continue
    el.style.verticalAlign = 'top'
    let last: HTMLElement | null = null
    let next = el.closest('p')?.nextElementSibling ?? null
    while (isEmpty(next)) {
      last = next
      next = next.nextElementSibling
    }
    if (!last || !(next instanceof HTMLElement)) continue
    const shown = picture.getBoundingClientRect()
    const scale = picture instanceof HTMLElement && picture.offsetHeight > 0 ? shown.height / picture.offsetHeight : 1
    const short = (shown.bottom - next.getBoundingClientRect().top) / scale
    // Added above the text after them (their margins meet, so the bigger one counts), not under the last empty line:
    // that line can be taken out with Backspace, and the room has to stay.
    const [under, over] = [parseFloat(getComputedStyle(last).marginBottom) || 0, parseFloat(getComputedStyle(next).marginTop) || 0]
    if (short > 0) next.style.marginTop = `${Math.max(under, over) + short}px`
  }
}

/**
 * Word (.docx) viewer: the file's pages laid out close to Word. Ctrl+wheel or +/− to zoom (50–300%). Fill in makes its
 * paragraphs and table cells typable; Save writes them into a copy in "My notes", and the original is only read.
 */
export function DocxViewer({ file, notes, startFilling, leaveGuard, ownerName, onOwnerName, signWork, grows, onGrowsChange, onColors, resume = {} }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const pagesRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [zoom, setZoom] = useState(1)
  const [idle, wake] = useIdle(IDLE_MS)
  /** The file on screen: the original or my copy. Set anew to load it. */
  const [shown, setShown] = useState<{ path: string } | null>(null)
  /** My filled-in copy, when there is one. */
  const [copy, setCopy] = useState<string | null>(null)
  const [fill, setFill] = useState(!!startFilling)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useToast<{ text: string; error: boolean }>()
  const [ask, setAsk] = useState<{ kind: 'leave'; proceed: () => void } | { kind: 'name'; then?: () => void } | null>(null)
  const [nameText, setNameText] = useState('')
  /** The file on screen as it is on disk (without the viewer's bookmarks): what the answers are written into. */
  const base = useRef<Uint8Array | null>(null)
  const spots = useRef<Spot[]>([])
  const busy = useRef(false)
  const latest = useRef({ dirty, ask, ownerName, signWork, shown, copy })
  latest.current = { dirty, ask, ownerName, signWork, shown, copy }

  // Which file opens: my copy when asked for (and there), else the original.
  useEffect(() => {
    let cancelled = false
    window.api.worksheetCopy(file.path).then(
      (found) => {
        if (cancelled) return
        setCopy(found)
        setShown({ path: (notes || startFilling) && found ? found : file.path })
      },
      () => !cancelled && setShown({ path: file.path })
    )
    return () => {
      cancelled = true
    }
  }, [file.path, notes, startFilling])

  useEffect(() => {
    if (!shown) return
    let cancelled = false
    setState('loading')
    void (async () => {
      try {
        const [bytes, { renderAsync }] = await Promise.all([window.api.readFile(shown.path), import('docx-preview')])
        const marked = await forViewing(bytes)
        // Laid out off screen first, so a file opened and left at once never lands on the page.
        const box = document.createElement('div')
        await renderAsync(marked.bytes, box, box, {
          className: 'docx',
          inWrapper: true,
          breakPages: true,
          // Fonts and web pages packed into the file are left out: nothing in it is loaded or run.
          ignoreFonts: true,
          renderAltChunks: false,
          renderComments: false,
          renderChanges: false
        })
        if (cancelled) return
        const pages = pagesRef.current!
        pages.replaceChildren(...box.childNodes)
        // A paragraph can be typed in when the screen shows exactly the text the file has for it.
        const found: Spot[] = []
        marked.texts.forEach((inFile, index) => {
          // A picture with no text is never a place to type: the empty lines under it are its room.
          if (marked.pictures[index] && inFile.trim() === '') return
          const el = pages.querySelector(`article [id="${paragraphMark(index)}"]`)?.closest('p')
          if (!el || found.some((s) => s.el === el)) return
          const text = shownText(el)
          if (sameLetters(text) !== sameLetters(inFile)) return
          found.push({ index, el, inFile, shown: text })
          if (marked.breaks[index]) el.dataset.fixed = '1'
          // An empty one shows typing in the font, size and colour the answer gets in the file: the question's font and size.
          const font = marked.fonts[index]
          if (font?.family) el.style.fontFamily = `"${font.family.replace(/["\\]/g, '')}"`
          if (font?.points) el.style.fontSize = `${font.points}pt`
          // An answer typed there is black, as it is saved, whatever colour the teacher gave the empty line.
          if (font) el.style.color = '#000000'
        })
        // Empty lines under an empty box are its room to write in, not boxes of their own.
        const empty = new Set(found.filter((s) => shownText(s.el).trim() === '' && !isFixed(s.el)).map((s) => s.el))
        for (const { el } of found) {
          if (!empty.has(el) || !empty.has(el.previousElementSibling as HTMLElement)) continue
          el.dataset.spare = '1'
          sizeSpare(el)
        }
        // Once every line has its height.
        floatPictures(pages)
        base.current = bytes
        spots.current = found
        setDirty(false)
        setState('ready')
        if (onColors) onColors(wordColors(pages))
      } catch {
        if (!cancelled) setState('failed')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [shown])

  // Fill in: the paragraphs take typing (plain text only, so nothing pasted brings its own look).
  useEffect(() => {
    if (state !== 'ready') return
    for (const { el } of spots.current) {
      // Empty lines left for an answer are its room, not places of their own (Shift+Enter makes one a box).
      if (isDeleted(el)) continue
      if (fill && !isSpare(el)) {
        el.setAttribute('contenteditable', 'plaintext-only')
        el.classList.add('fill-spot')
        el.classList.toggle('fill-empty', shownText(el).trim() === '')
      } else {
        el.removeAttribute('contenteditable')
        el.classList.remove('fill-spot', 'fill-empty')
      }
    }
  }, [fill, state])

  // Grow on shows every empty line again; off, each box gives up the ones its answer has taken.
  useEffect(() => {
    if (state !== 'ready') return
    for (const { el } of spots.current) if (!isSpare(el) && !isDeleted(el)) fitBox(el, grows)
  }, [grows, state])

  /** After typing: the box's empty lines follow its answer, and the box shows whether it's empty. */
  function onTyped(e: React.FormEvent) {
    const box = (e.target as HTMLElement).closest<HTMLElement>('.fill-spot')
    if (!box) return
    setDirty(true)
    box.classList.toggle('fill-empty', shownText(box).trim() === '')
    fitBox(box, grows)
  }

  /** Enter: a new line in this box only. With Grow off it needs an empty line under the box to take. */
  function newLine(box: HTMLElement) {
    if (!grows && !hasRoomForLine(box)) {
      setToast({ text: 'No room left in this box. Turn on Grow to add more lines.', error: false })
      return
    }
    document.execCommand('insertText', false, '\n')
  }

  /** Shift+Enter: the empty line right under this box becomes a new box, when it's free. */
  function newBox(box: HTMLElement) {
    const split = splitBox(box)
    if (!split) {
      setToast({ text: 'There’s no free line right under this box for a new one.', error: false })
      return
    }
    split.setAttribute('contenteditable', 'plaintext-only')
    split.classList.add('fill-spot', 'fill-empty')
    fitBox(box, grows)
    fitBox(split, grows)
    split.focus()
  }

  /**
   * Backspace at the start of a box, or Delete at its end, takes out an empty line as Word does: the box itself when
   * it is empty (the caret goes to the line beside it), else the empty line before or after it. Two lines with text
   * are never joined. False when the key does what it does inside the text.
   */
  function removeLine(box: HTMLElement, side: 'before' | 'after'): boolean {
    const selection = window.getSelection()
    if (!selection || !selection.isCollapsed || !selection.anchorNode || !box.contains(selection.anchorNode)) return false
    const range = document.createRange()
    range.selectNodeContents(box)
    if (side === 'before') range.setEnd(selection.anchorNode, selection.anchorOffset)
    else range.setStart(selection.anchorNode, selection.anchorOffset)
    const between = shownText(range.cloneContents())
    // The browser can leave a line break at the end of a typed-in box; it isn't text.
    if (between !== '' && !(side === 'after' && between === '\n')) return false
    const isEmpty = (el: HTMLElement) => shownText(el).trim() === ''
    const isLine = (el: HTMLElement | null): el is HTMLElement => !!el && !isFixed(el) && spots.current.some((s) => s.el === el)
    const beside = lineBeside(box, side)
    // A table cell always keeps one line.
    const kept = (el: HTMLElement) => !!lineBeside(el, 'before') || !!lineBeside(el, 'after')
    let gone: HTMLElement | null = null
    if (isEmpty(box) && !isFixed(box) && kept(box)) gone = box
    else if (isLine(beside) && isEmpty(beside)) gone = beside
    if (!gone) {
      if (beside) setToast({ text: 'Only empty lines can be taken out; lines with text stay apart.', error: false })
      return true
    }
    // An empty box taken out leaves its empty lines as they are: the first becomes a box of its own, so they never turn
    // into room for the line above, which would use them up for its own wrapped text.
    if (!isSpare(gone)) {
      const freed = splitBox(gone)
      if (freed) {
        freed.setAttribute('contenteditable', 'plaintext-only')
        freed.classList.add('fill-spot', 'fill-empty')
      }
    }
    // Where the caret goes when the box itself is taken out: the nearest line to type in, at its end or start.
    let to: HTMLElement | null = null
    if (gone === box) {
      for (let at = lineBeside(box, side); at && !to; at = lineBeside(at, side)) if (at.isContentEditable) to = at
      for (let at = lineBeside(box, side === 'before' ? 'after' : 'before'); at && !to; at = lineBeside(at, side === 'before' ? 'after' : 'before')) if (at.isContentEditable) to = at
    }
    const above = lineBeside(gone, 'before')
    deleteLine(gone)
    setDirty(true)
    // The box above may now have more room, or less.
    if (above && above.isContentEditable) fitBox(above, grows)
    if (to) {
      to.focus()
      const caret = document.createRange()
      caret.selectNodeContents(to)
      // Backspace ends at the end of the line before; Delete at the start of the line after.
      caret.collapse(side === 'after')
      selection.removeAllRanges()
      selection.addRange(caret)
    }
    return true
  }

  function toggleFill() {
    // Filling in goes on from my copy, when there is one.
    if (!fill && copy && shown?.path !== copy && !dirty) setShown({ path: copy })
    setFill(!fill)
  }

  const save = useCallback(async (): Promise<boolean> => {
    if (busy.current || !base.current) return false
    if (latest.current.signWork && !cleanOwnerName(latest.current.ownerName)) {
      setNameText('')
      setAsk({ kind: 'name', then: () => void save() })
      return false
    }
    busy.current = true
    setSaving(true)
    try {
      const answers: Answer[] = []
      for (const spot of spots.current) {
        const now = textNow(spot)
        const textChanged = sameLetters(now) !== sameLetters(spot.shown)
        // An empty line an answer above has used up, or one taken out with Backspace or Delete, is left out of the file.
        if (isUsedUp(spot.el) || isDeleted(spot.el)) {
          answers.push({ index: spot.index, looks: [], remove: true })
          continue
        }
        if (!textChanged && !hasMarks(spot.el)) continue
        answers.push({ index: spot.index, text: textChanged ? answerOf(spot, now) : undefined, looks: looksOf(spot.el, now.length) })
      }
      const bytes = await withAnswers(base.current, answers, latest.current.signWork ? latest.current.ownerName : '')
      const saved = await window.api.saveWorksheet(file.path, bytes)
      setCopy(saved.path)
      // Shown again from the saved copy: what's on screen is what's in the file.
      setShown({ path: saved.path })
      setToast({ text: `Saved to ${saved.shown}`, error: false })
      return true
    } catch (e) {
      // Electron prefixes IPC errors with where they came from; keep only the message.
      const message = errorText(e)
      setToast({ text: `Couldn’t save: ${/EBUSY|EPERM/.test(message) ? 'your copy is open in another program (Word?). Close it there and try again.' : message}`, error: true })
      return false
    } finally {
      busy.current = false
      setSaving(false)
    }
  }, [file.path])

  const zoomBy = useCallback((factor: number) => setZoom((z) => clamp(z * factor)), [])
  useScrollResume(scrollRef, state === 'ready', resume)

  /** Fit: the page as wide as the window allows, with the same margin around it as at 100%. */
  const fit = useCallback(() => {
    const page = pagesRef.current?.querySelector<HTMLElement>('section.docx')
    const box = scrollRef.current
    if (!page || !box) return
    setZoom((z) => clamp((box.clientWidth - 2 * PAGE_MARGIN) / (page.getBoundingClientRect().width / z)))
  }, [])

  // Ctrl+wheel zooms; the wheel alone scrolls. Needs a non-passive listener.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      zoomBy(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 16 : 1) * 0.0015))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomBy, state])

  // Keys from Settings: save, zoom in and out, actual size. While typing an answer, plain keys are letters. Only in the tab on screen.
  const pane = usePane()
  const paneRef = useRef(pane)
  paneRef.current = pane
  useEffect(() => {
    if (!pane.active) return
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.dialog-backdrop')) return
      if (pressed(e, 'save')) {
        e.preventDefault()
        if (fill) void save()
        return
      }
      const typing = (e.target as HTMLElement | null)?.isContentEditable
      if (typing && !e.ctrlKey && !e.altKey && !e.metaKey) {
        // Typing never reaches the app's own keys. Enter: a new line in this box; Shift+Enter: a new box under it;
        // Esc finishes.
        e.stopPropagation()
        const box = (e.target as HTMLElement).closest<HTMLElement>('.fill-spot')
        if (e.key === 'Enter' && box) {
          e.preventDefault()
          if (e.shiftKey) newBox(box)
          else newLine(box)
        }
        if ((e.key === 'Backspace' || e.key === 'Delete') && box && !e.shiftKey && removeLine(box, e.key === 'Backspace' ? 'before' : 'after')) {
          e.preventDefault()
        }
        if (e.key === 'Escape') (e.target as HTMLElement).blur()
        return
      }
      const keys: [ShortcutId, () => void][] = [
        ['zoomIn', () => zoomBy(ZOOM_STEP)],
        ['zoomOut', () => zoomBy(1 / ZOOM_STEP)],
        ['fit', fit],
        ['actualSize', () => setZoom(1)]
      ]
      const action = keys.find(([id]) => pressed(e, id))?.[1]
      if (action) {
        e.preventDefault()
        action()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [zoomBy, fit, fill, save, grows, pane.active])

  // Leaving the file or closing the app with unsaved answers asks first.
  useEffect(() => {
    leaveGuard.current = (proceed) => {
      if (latest.current.ask) return true
      if (!latest.current.dirty) return false
      setAsk({ kind: 'leave', proceed })
      return true
    }
    let closing = false
    const onClose = (e: BeforeUnloadEvent) => {
      const asked = leaveGuard.current?.(() => {
        closing = true
        window.close()
      })
      if (closing || !asked) return
      // A tab in the background comes forward, so its question can be seen.
      if (!paneRef.current.active) paneRef.current.reveal()
      e.preventDefault()
      e.returnValue = false
    }
    window.addEventListener('beforeunload', onClose)
    return () => {
      leaveGuard.current = null
      window.removeEventListener('beforeunload', onClose)
    }
  }, [leaveGuard])

  /** A highlight or a text colour on the selected text. */
  function look(change: { hl?: string; ink?: string }) {
    if (applyLook(spots.current.filter((s) => s.el.isContentEditable).map((s) => s.el), change)) setDirty(true)
    else setToast({ text: 'Select some text first, then pick a colour.', error: false })
  }

  function onPagesClick(e: React.MouseEvent) {
    const target = e.target as Element
    // A web link opens in the browser; a link to a place in the file goes there. While filling in, a plain click types
    // in the link's text and Ctrl+click follows it, as in Word.
    const link = target.closest('a')
    if (link) {
      e.preventDefault()
      if (!fill || e.ctrlKey) {
        const href = link.getAttribute('href') ?? ''
        if (/^https?:\/\//i.test(href)) void window.api.openLink(href)
        else if (href.startsWith('#')) {
          const id = decodeURIComponent(href.slice(1))
          const spot = pagesRef.current?.querySelector(`[id="${CSS.escape(id)}"], [name="${CSS.escape(id)}"]`)
          spot?.scrollIntoView({ block: 'start' })
        }
        return
      }
    }
    // A click anywhere in a table cell starts typing in it.
    if (fill && !target.closest('.fill-spot')) target.closest('td')?.querySelector<HTMLElement>('.fill-spot')?.focus()
  }

  if (state === 'failed') {
    return (
      <div className="stage stage-message">
        <p>This Word file could not be opened. It may have been moved, deleted or damaged.</p>
      </div>
    )
  }

  const percent = Math.round(zoom * 100)
  const cleanName = cleanOwnerName(nameText)
  const closeAsk = () => setAsk(null)
  return (
    <div className="stage stage-docx" onPointerMove={wake}>
      <div ref={scrollRef} className="docx-scroll">
        <div ref={pagesRef} className={`docx-pages${fill ? ' filling' : ''}`} style={{ zoom }} onClickCapture={onPagesClick} onInput={onTyped} />
        {state === 'ready' && <DoneAtEnd done={resume.done} />}
      </div>
      {state === 'loading' && <span className="spinner stage-spinner" role="status" aria-label="Opening" />}
      {toast && <Toast text={toast.text} error={toast.error} />}
      {state === 'ready' && (
        // While filling in, clicking the toolbar must not take the selection or the place being typed in away.
        <div className={`viewer-toolbar overlay${idle && !fill ? ' idle' : ''}`} onPointerEnter={wake} onPointerDown={fill ? (e) => e.preventDefault() : undefined} role="toolbar" aria-label="Word file">
          {fill && (
            <>
              <span className="test-toolbar-label">Highlight</span>
              {HIGHLIGHTS.map((h) => (
                <button key={h.value} className="overlay-btn swatch-btn" onClick={() => look({ hl: h.value })} title={h.value === 'none' ? 'Take the highlight off the selected text' : `Highlight the selected text: ${h.name.toLowerCase()}`} aria-label={h.name}>
                  <span className={`swatch${h.value === 'none' ? ' swatch-none' : ''}`} style={{ background: h.css }} />
                </button>
              ))}
              <span className="overlay-sep" />
              <span className="test-toolbar-label">Text</span>
              {INKS.map((ink) => (
                <button key={ink.value} className="overlay-btn swatch-btn" onClick={() => look({ ink: ink.value })} title={`Colour the selected text: ${ink.name.toLowerCase()}`} aria-label={`${ink.name} text`}>
                  <span className="swatch" style={{ background: ink.css }} />
                </button>
              ))}
              <span className="overlay-sep" />
            </>
          )}
          <button
            className={`overlay-btn overlay-text-btn${fill ? ' toggled' : ''}`}
            onClick={toggleFill}
            aria-pressed={fill}
            title={fill ? 'Stop filling in' : copy ? 'Fill in: go on typing your answers in your copy' : 'Fill in: type your answers. They are saved in a copy; this file stays as it is'}
            data-tour="fill-in"
          >
            Fill in
          </button>
          {fill && (
            <button className="overlay-btn overlay-text-btn" onClick={() => void save()} disabled={!dirty || saving} title={tip('save', 'Save your copy in My notes')}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          )}
          {fill && (
            <button
              className={`overlay-btn overlay-text-btn${grows ? ' toggled' : ''}`}
              onClick={() => onGrowsChange(!grows)}
              aria-pressed={grows}
              title={grows ? 'Grow is on: answer boxes get taller with each new line. Click to keep them their size' : 'Grow is off: a new line uses an empty line under the box, so the worksheet keeps its size. Click to let boxes grow'}
            >
              Grow
            </button>
          )}
          <span className="overlay-sep" />
          <button className="overlay-btn" onClick={() => zoomBy(1 / ZOOM_STEP)} disabled={zoom <= MIN_ZOOM + 0.001} title={tip('zoomOut', 'Zoom out')} aria-label="Zoom out">
            <MinusIcon />
          </button>
          <span className="zoom-percent" aria-live="polite">
            {percent}%
          </span>
          <button className="overlay-btn" onClick={() => zoomBy(ZOOM_STEP)} disabled={zoom >= MAX_ZOOM - 0.001} title={tip('zoomIn', 'Zoom in')} aria-label="Zoom in">
            <PlusIcon />
          </button>
          <span className="overlay-sep" />
          <button className="overlay-btn overlay-text-btn" onClick={fit} title={tip('fit', 'Fit to window')}>
            Fit
          </button>
          <button className="overlay-btn overlay-text-btn" onClick={() => setZoom(1)} disabled={percent === 100} title={tip('actualSize', 'Actual size')}>
            100%
          </button>
        </div>
      )}
      {ask?.kind === 'name' && (
        <Dialog title="Your name" onClose={closeAsk}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!cleanName) return
              const then = ask.then
              void onOwnerName(cleanName).then(() => {
                // The save reads the name that was just set.
                latest.current.ownerName = cleanName
                closeAsk()
                then?.()
              })
            }}
          >
            <p className="helper">Put my name on my work is on: your name goes at the start of the file name of every worksheet you fill in and as its first line, so your teacher sees whose it is. You type it once; it can be changed, or switched off, in Settings.</p>
            <input className="input" value={nameText} onChange={(e) => setNameText(e.target.value)} placeholder="Full name" aria-label="Your name" maxLength={60} autoFocus />
            <p className="helper">{cleanName ? `Your copy: “${ownerFileName(cleanName, file.name)}”` : ' '}</p>
            <div className="dialog-actions">
              <button type="button" className="btn" onClick={closeAsk}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={!cleanName}>
                Save
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {ask?.kind === 'leave' && (
        <Dialog title="Save your answers?" onClose={closeAsk}>
          <p className="helper">Your latest answers aren’t saved yet.</p>
          <div className="dialog-actions">
            <button className="btn" onClick={closeAsk}>
              Cancel
            </button>
            <button
              className="btn"
              onClick={() => {
                closeAsk()
                ask.proceed()
              }}
            >
              Discard
            </button>
            <button
              className="btn btn-primary"
              disabled={saving}
              onClick={() => {
                const { proceed } = ask
                closeAsk()
                void save().then((saved) => saved && proceed())
              }}
            >
              Save
            </button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
