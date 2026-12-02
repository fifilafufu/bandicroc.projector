import { useCallback, useEffect, useRef, useState } from 'react'
import { PART_WORDS, readSheet, writeSheet, type Block, type Part, type PartWord } from '../../shared/answerSheet'
import type { ShortcutId } from '../../shared/shortcuts'
import type { FileEntry } from '../../shared/types'
import type { LeaveGuard } from '../annotate/useSaveCopy'
import { errorText } from '../app/errorText'
import { usePane } from '../app/pane'
import { pressed, tip } from '../app/shortcuts'
import { Dialog } from '../components/Dialog'
import { CameraIcon, MinusIcon, PlusIcon, TrashIcon } from '../components/icons'
import { partPicture } from './answerPicture'
import { Toast, useToast } from '../components/Toast'
import { blocksToHtml, htmlToBlocks, pictureBlock, pictureHtml, type ReadNote } from './answerHtml'
import { DoneAtEnd, useScrollResume, type Resume } from './resume'
import { useIdle } from './useIdle'
import { ZOOM_STEP } from './zoom'

const IDLE_MS = 2000
/** The sheet saves by itself this long after the last change. */
const AUTOSAVE_MS = 2000
const MIN_ZOOM = 0.5
const MAX_ZOOM = 3
/** The page's width at 100% (A4) and the room around it. */
const PAGE_WIDTH = 794
const PAGE_MARGIN = 24
const clamp = (zoom: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))

interface Props {
  file: FileEntry
  leaveGuard: React.RefObject<LeaveGuard | null>
  /** My name as the sheet's first line, or empty for none (Sign my work). */
  owner: string
  /** Picking Question or Zadanie on a sheet: remembered as the word new sheets start with. */
  onWord?: (word: PartWord) => void
  resume?: Resume
}

/** One numbered part on screen: its boxes (typed in directly) and what it was loaded with. */
interface PartView {
  id: number
  initial: Part
}

/** Whether a box has nothing in it: no text and no picture. */
const isBlank = (el: HTMLElement): boolean => (el.textContent ?? '').trim() === '' && !el.querySelector('img')

/**
 * An answer sheet: a page typed in directly. Each numbered part has a box for the pasted question and the answer
 * under it. Pasting keeps the words with bold, italic, underline and lists, and pictures; saving (Ctrl+S, Save, or
 * closing the tab) writes the whole sheet as a Word file in Answer sheets.
 */
export function AnswerSheetViewer({ file, leaveGuard, owner, onWord, resume = {} }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [parts, setParts] = useState<PartView[]>([])
  // The headings' word, as the file has it ("Question 1" or "Zadanie 1").
  const [word, setWord] = useState<PartWord>('Question')
  const lower = word.toLowerCase()
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [idle, wake] = useIdle(IDLE_MS)
  const [toast, setToast] = useToast<{ text: string; error: boolean }>()
  const [ask, setAsk] = useState<{ kind: 'remove'; id: number; n: number } | { kind: 'failed'; message: string; proceed: () => void } | null>(null)
  const boxes = useRef(new Map<number, { ask: HTMLDivElement | null; answer: HTMLDivElement | null }>())
  const filled = useRef(new WeakSet<HTMLElement>())
  const nextId = useRef(1)
  const busy = useRef(false)
  /** Counts changes, so a save only marks the sheet saved when nothing changed while it was being written. */
  const edits = useRef(0)
  const autoTimer = useRef<number | undefined>(undefined)
  const latest = useRef({ dirty, ask, owner, word })
  latest.current = { dirty, ask, owner, word }

  useEffect(() => {
    let cancelled = false
    setState('loading')
    void (async () => {
      try {
        const bytes = await window.api.readFile(file.path)
        const sheet = await readSheet(bytes, (xml) => new DOMParser().parseFromString(xml, 'application/xml'))
        if (cancelled) return
        boxes.current.clear()
        setParts(sheet.parts.map((initial) => ({ id: nextId.current++, initial })))
        setWord(sheet.word ?? 'Question')
        setDirty(false)
        setState('ready')
      } catch {
        if (!cancelled) setState('failed')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [file.path])

  /** Every part as it is on screen now. */
  const partsNow = useCallback((): Part[] => {
    return parts.map((p) => {
      const b = boxes.current.get(p.id)
      return { question: b?.ask ? htmlToBlocks(b.ask, false) : p.initial.question, answer: b?.answer ? htmlToBlocks(b.answer, false) : p.initial.answer }
    })
  }, [parts])
  const partsNowRef = useRef(partsNow)
  partsNowRef.current = partsNow

  /** Writes the sheet. `quiet`: a save by itself, which shows no "Saved" note (the Save button says it). */
  const save = useCallback(async (quiet = false): Promise<boolean> => {
    if (busy.current) return false
    busy.current = true
    setSaving(true)
    window.clearTimeout(autoTimer.current)
    const at = edits.current
    try {
      const bytes = await writeSheet({ parts: partsNowRef.current(), word: latest.current.word }, latest.current.owner)
      await window.api.saveAnswerSheet(file.path, bytes)
      // Typed while it was being written: that is still to save.
      if (edits.current === at) setDirty(false)
      else autoTimer.current = window.setTimeout(() => void autoSaveRef.current(), AUTOSAVE_MS)
      if (!quiet) setToast({ text: `Saved ${file.name}`, error: false })
      return true
    } catch (e) {
      const message = errorText(e)
      throw new Error(/EBUSY|EPERM/.test(message) ? 'the sheet is open in another program (Word?). Close it there and try again.' : message)
    } finally {
      busy.current = false
      setSaving(false)
    }
  }, [file.path, file.name, setToast])

  /** A save by itself: when it fails, it says so once and tries again after the next change. */
  const autoSave = async () => {
    if (!latest.current.dirty) return
    if (busy.current) {
      autoTimer.current = window.setTimeout(() => void autoSaveRef.current(), AUTOSAVE_MS)
      return
    }
    try {
      await save(true)
    } catch (e) {
      setToast({ text: `Couldn’t save: ${errorText(e)}`, error: true })
    }
  }
  const autoSaveRef = useRef(autoSave)
  autoSaveRef.current = autoSave
  /** Every change: the sheet is unsaved, and saves by itself once the typing stops. */
  const changed = useCallback(() => {
    edits.current++
    latest.current.dirty = true
    setDirty(true)
    window.clearTimeout(autoTimer.current)
    autoTimer.current = window.setTimeout(() => void autoSaveRef.current(), AUTOSAVE_MS)
  }, [])
  useEffect(() => () => window.clearTimeout(autoTimer.current), [])

  const saveNow = useCallback(async (): Promise<boolean> => {
    try {
      return await save()
    } catch (e) {
      setToast({ text: `Couldn’t save: ${errorText(e)}`, error: true })
      return false
    }
  }, [save, setToast])

  // Closing the tab or the app saves first; if that fails, it asks.
  useEffect(() => {
    leaveGuard.current = (proceed) => {
      if (latest.current.ask) return true
      if (!latest.current.dirty) return false
      save().then(
        () => proceed(),
        (e) => setAsk({ kind: 'failed', message: errorText(e), proceed })
      )
      return true
    }
    let closing = false
    const onClose = (e: BeforeUnloadEvent) => {
      const asked = leaveGuard.current?.(() => {
        closing = true
        window.close()
      })
      if (closing || !asked) return
      e.preventDefault()
      e.returnValue = false
    }
    window.addEventListener('beforeunload', onClose)
    return () => {
      leaveGuard.current = null
      window.removeEventListener('beforeunload', onClose)
    }
  }, [leaveGuard, save])

  const zoomBy = useCallback((factor: number) => setZoom((z) => clamp(z * factor)), [])
  const fit = useCallback(() => {
    const box = scrollRef.current
    if (box) setZoom(clamp((box.clientWidth - 2 * PAGE_MARGIN) / PAGE_WIDTH))
  }, [])
  useScrollResume(scrollRef, state === 'ready', resume)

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

  function addQuestion() {
    const id = nextId.current++
    setParts((list) => [...list, { id, initial: { question: [], answer: [] } }])
    changed()
    // The new question's box takes the typing, once it is on the page.
    requestAnimationFrame(() => {
      const box = boxes.current.get(id)?.ask
      box?.focus()
      box?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    })
  }

  /** The camera: just this part, as a picture named and copied like a snip, with the snip pop-up. */
  async function picture(index: number) {
    try {
      const part = partsNowRef.current()[index]
      const name = await window.api.saveAnswerPicture(file.path, await partPicture(part, index + 1, latest.current.owner, latest.current.word))
      setToast({ text: `Saved and copied ${name}`, error: false })
    } catch (e) {
      setToast({ text: `Couldn’t make the picture: ${errorText(e)}`, error: true })
    }
  }

  function removeQuestion(id: number) {
    setParts((list) => list.filter((p) => p.id !== id))
    boxes.current.delete(id)
    changed()
  }

  // Keys: save, zoom; while typing, plain keys are letters, Tab is a tab.
  const pane = usePane()
  useEffect(() => {
    if (!pane.active) return
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.dialog-backdrop')) return
      if (pressed(e, 'save')) {
        e.preventDefault()
        void saveNow()
        return
      }
      const typing = (e.target as HTMLElement | null)?.isContentEditable
      if (typing && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.stopPropagation()
        if (e.key === 'Tab' && !e.shiftKey) {
          e.preventDefault()
          document.execCommand('insertText', false, '\t')
        }
        if (e.key === 'Escape') (e.target as HTMLElement).blur()
        return
      }
      if (typing) return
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
  }, [pane.active, saveNow, zoomBy, fit])

  /** Paste: a picture goes in as it is; text from a website keeps its words, bold, italic, underline and lists. */
  async function onPaste(e: React.ClipboardEvent<HTMLDivElement>) {
    const data = e.clipboardData
    const html = data.getData('text/html')
    const text = data.getData('text/plain')
    const files = Array.from(data.items)
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((f): f is File => f !== null)
    e.preventDefault()
    // A picture copied on its own (Copy image, a snip): its bytes, not the web page's link to it.
    const onlyPicture = files.length > 0 && (!html || !/\S/.test(new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''))
    if (onlyPicture) {
      const blocks = (await Promise.all(files.map(pictureBlock))).filter((b): b is Extract<Block, { kind: 'img' }> => b !== null)
      if (blocks.length === 0) return setToast({ text: 'That picture can’t be read.', error: true })
      document.execCommand('insertHTML', false, blocks.map((b) => `<p>${pictureHtml(b)}</p>`).join(''))
      return
    }
    if (html) {
      const note: ReadNote = { leftOutPictures: 0 }
      const blocks = htmlToBlocks(new DOMParser().parseFromString(html, 'text/html').body, true, note)
      if (blocks.length > 0) {
        // A single line goes into the line being typed; more become lines of their own.
        const single = blocks.length === 1 && blocks[0].kind === 'p' && !blocks[0].list
        const out = blocksToHtml(blocks)
        document.execCommand('insertHTML', false, single ? out.replace(/^<p>|<\/p>$/g, '') : out)
      }
      if (note.leftOutPictures > 0)
        setToast({ text: `${note.leftOutPictures === 1 ? 'A picture' : `${note.leftOutPictures} pictures`} from the page didn’t come along: right-click it there, Copy image, and paste it here.`, error: false })
      return
    }
    if (text) document.execCommand('insertText', false, text.replace(/\r\n?/g, '\n'))
  }

  function onInput(e: React.FormEvent<HTMLDivElement>) {
    const box = e.currentTarget
    box.classList.toggle('as-empty', isBlank(box))
    changed()
  }

  /** A box's ref: filled once with what the part was loaded with, then left to the typing. */
  const boxRef = (id: number, which: 'ask' | 'answer', blocks: Block[]) => (el: HTMLDivElement | null) => {
    // React hands a new ref on every render: a box is filled only the first time it is seen.
    if (!el) return
    const entry = boxes.current.get(id) ?? { ask: null, answer: null }
    if (!filled.current.has(el)) {
      filled.current.add(el)
      el.innerHTML = blocksToHtml(blocks)
      el.classList.toggle('as-empty', isBlank(el))
    }
    entry[which] = el
    boxes.current.set(id, entry)
  }

  function format(command: 'bold' | 'italic' | 'underline' | 'insertUnorderedList' | 'insertOrderedList') {
    const at = document.getSelection()?.anchorNode
    const inBox = at && (at instanceof Element ? at : at.parentElement)?.closest('.as-box')
    if (!inBox) return setToast({ text: 'Click into a question or an answer first.', error: false })
    document.execCommand(command)
    changed()
  }

  if (state === 'failed') {
    return (
      <div className="stage stage-message">
        <p>This answer sheet could not be opened. It may have been moved, deleted or damaged.</p>
      </div>
    )
  }

  const percent = Math.round(zoom * 100)
  return (
    <div className="stage stage-docx" onPointerMove={wake}>
      <div ref={scrollRef} className="docx-scroll">
        {state === 'ready' && (
          <div className="as-pages" style={{ zoom }}>
            <article className="as-page" onFocus={() => document.execCommand('defaultParagraphSeparator', false, 'p')}>
              {owner && <p className="as-owner">{owner}</p>}
              {parts.map((part, i) => (
                <section key={part.id} className="as-part" data-part={i + 1}>
                  <div className="as-head">
                    <h3 className="as-heading">
                      {word} {i + 1}
                    </h3>
                    <button className="icon-btn icon-btn-small as-tool as-camera" title={`Save ${lower} ${i + 1} and its answer as a picture, copied to paste or upload`} aria-label={`Picture of ${lower} ${i + 1}`} onClick={() => void picture(i)}>
                      <CameraIcon />
                    </button>
                    <span className="as-head-tools">
                      {parts.length > 1 && (
                        <button
                          className="icon-btn icon-btn-small as-tool"
                          title={`Take out ${lower} ${i + 1}`}
                          aria-label={`Take out ${lower} ${i + 1}`}
                          onClick={() => {
                            const b = boxes.current.get(part.id)
                            if ((b?.ask && !isBlank(b.ask)) || (b?.answer && !isBlank(b.answer))) setAsk({ kind: 'remove', id: part.id, n: i + 1 })
                            else removeQuestion(part.id)
                          }}
                        >
                          <TrashIcon />
                        </button>
                      )}
                    </span>
                  </div>
                  <div ref={boxRef(part.id, 'ask', part.initial.question)} className="as-box as-ask" contentEditable suppressContentEditableWarning data-placeholder="Paste the question here" onInput={onInput} onPaste={(e) => void onPaste(e)} />
                  <div ref={boxRef(part.id, 'answer', part.initial.answer)} className="as-box as-answer" contentEditable suppressContentEditableWarning data-placeholder="Your answer" onInput={onInput} onPaste={(e) => void onPaste(e)} />
                </section>
              ))}
              <button className="btn as-add" onClick={addQuestion}>
                <PlusIcon /> {word} {parts.length + 1}
              </button>
            </article>
            <DoneAtEnd done={resume.done} />
          </div>
        )}
      </div>
      {state === 'loading' && <span className="spinner stage-spinner" role="status" aria-label="Opening" />}
      {toast && <Toast text={toast.text} error={toast.error} />}
      {state === 'ready' && (
        <div className={`viewer-toolbar overlay${idle ? ' idle' : ''}`} onPointerEnter={wake} onPointerDown={(e) => e.preventDefault()} role="toolbar" aria-label="Answer sheet">
          <button className="overlay-btn as-fmt" onClick={() => format('bold')} title="Bold (Ctrl+B)" aria-label="Bold">
            <b>B</b>
          </button>
          <button className="overlay-btn as-fmt" onClick={() => format('italic')} title="Italic (Ctrl+I)" aria-label="Italic">
            <i>I</i>
          </button>
          <button className="overlay-btn as-fmt" onClick={() => format('underline')} title="Underline (Ctrl+U)" aria-label="Underline">
            <u>U</u>
          </button>
          <button className="overlay-btn overlay-text-btn" onClick={() => format('insertUnorderedList')} title="Bulleted list" aria-label="Bulleted list">
            • List
          </button>
          <button className="overlay-btn overlay-text-btn" onClick={() => format('insertOrderedList')} title="Numbered list" aria-label="Numbered list">
            1. List
          </button>
          <span className="overlay-sep" />
          <button className="overlay-btn overlay-text-btn" onClick={addQuestion} title={`Add the next numbered ${lower}`}>
            + {word}
          </button>
          <button className="overlay-btn overlay-text-btn" onClick={() => void saveNow()} disabled={!dirty || saving} title={tip('save', 'Save the answer sheet (it also saves when the tab closes)')}>
            {saving ? 'Saving…' : dirty ? 'Save' : 'Saved'}
          </button>
          <span className="overlay-sep" />
          <span className="as-word" role="group" aria-label="Headings in">
            {PART_WORDS.map((w) => (
              <button
                key={w}
                className={`overlay-btn overlay-text-btn${w === word ? ' toggled' : ''}`}
                aria-pressed={w === word}
                title={w === 'Zadanie' ? 'Headings in Polish: Zadanie 1, Zadanie 2… (new sheets start this way too)' : 'Headings in English: Question 1, Question 2… (new sheets start this way too)'}
                onClick={() => {
                  if (w === word) return
                  setWord(w)
                  changed()
                  onWord?.(w)
                }}
              >
                {w}
              </button>
            ))}
          </span>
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
      {ask?.kind === 'remove' && (
        <Dialog title={`Take out ${lower} ${ask.n}?`} onClose={() => setAsk(null)}>
          <p className="helper">Its question and answer go with it. The ones after it are numbered again.</p>
          <div className="dialog-actions">
            <button className="btn" onClick={() => setAsk(null)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                removeQuestion(ask.id)
                setAsk(null)
              }}
            >
              Take it out
            </button>
          </div>
        </Dialog>
      )}
      {ask?.kind === 'failed' && (
        <Dialog title="Couldn’t save the answer sheet" onClose={() => setAsk(null)}>
          <p className="helper error">{ask.message}</p>
          <div className="dialog-actions">
            <button
              className="btn"
              onClick={() => {
                setAsk(null)
                ask.proceed()
              }}
            >
              Close without saving
            </button>
            <button className="btn btn-primary" onClick={() => setAsk(null)}>
              Keep it open
            </button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
