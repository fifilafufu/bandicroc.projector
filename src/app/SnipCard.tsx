import { useCallback, useEffect, useRef, useState } from 'react'
import type { SnipCardInfo } from '../../shared/snip'
import { errorText } from './errorText'

/** How long the pop-up stays when the mouse isn't on it. */
const STAYS_MS = 8000

/**
 * The pop-up after a snip, in a small window of its own in the bottom right of the screen: the snip to drag onto an
 * upload page, Rename, Open folder and ×. It closes by itself after a while unless the mouse is on it or a name is being typed.
 */
export function SnipCard() {
  const [info, setInfo] = useState<SnipCardInfo | null>(null)
  const [naming, setNaming] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  // Sign my work, switched here too; my name is needed for it.
  const [sign, setSign] = useState<{ on: boolean; name: string } | null>(null)
  // Bumped by every new snip, so the time starts again.
  const [shown, setShown] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  const load = useCallback(() => {
    void window.api.snipCardInfo().then((next) => {
      setInfo(next)
      setNaming(null)
      setProblem(null)
      setShown((n) => n + 1)
    })
  }, [])
  useEffect(() => {
    // The window is see-through around the card.
    document.documentElement.classList.add('snip-card-window')
    load()
    return window.api.onSnipCard(load)
  }, [load])
  useEffect(() => {
    void window.api.getSettings().then((s) => setSign({ on: s.signWork, name: s.ownerName }))
    return window.api.onSettingsChanged((patch) => setSign((now) => now && { on: patch.signWork ?? now.on, name: patch.ownerName ?? now.name }))
  }, [])

  async function switchSign(on: boolean) {
    setSign((now) => now && { ...now, on })
    await window.api.updateSettings({ signWork: on })
    const next = await window.api.snipSign(on)
    if (next) setInfo(next)
  }

  useEffect(() => {
    if (over || naming !== null || !info) return
    const timer = setTimeout(() => void window.api.snipClose(), STAYS_MS)
    return () => clearTimeout(timer)
  }, [over, naming, info, shown])

  useEffect(() => {
    if (naming !== null) input.current?.select()
    // Only when typing starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [naming !== null])

  async function rename() {
    if (naming === null) return
    try {
      const next = await window.api.snipRename(naming)
      if (next) setInfo(next)
      setNaming(null)
      setProblem(null)
    } catch (error) {
      setProblem(errorText(error))
    }
  }

  if (!info) return null
  const bare = info.name.replace(/\.png$/i, '')
  return (
    <div className="snip-card" onMouseEnter={() => setOver(true)} onMouseLeave={() => setOver(false)}>
      <img
        className="snip-card-thumb"
        src={info.thumb}
        alt=""
        draggable
        title="Drag onto an upload page"
        onDragStart={(e) => {
          e.preventDefault()
          window.api.snipDrag()
        }}
      />
      <div className="snip-card-body">
        <span className="snip-card-label">Snip saved and copied</span>
        {naming === null ? (
          <span className="snip-card-name" title={info.path}>
            {info.name}
          </span>
        ) : (
          <input
            ref={input}
            className="input snip-card-input"
            value={naming}
            aria-label="Name of the snip"
            onChange={(e) => {
              setNaming(e.target.value)
              setProblem(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void rename()
              if (e.key === 'Escape') {
                setNaming(null)
                setProblem(null)
              }
            }}
          />
        )}
        {problem ? <span className="snip-card-problem">{problem}</span> : <span className="snip-card-hint">Drag the picture onto an upload page</span>}
        <div className="snip-card-actions">
          {naming === null ? (
            <button className="btn btn-small" onClick={() => setNaming(bare)}>
              Rename
            </button>
          ) : (
            <button className="btn btn-small btn-primary" onClick={() => void rename()}>
              Save name
            </button>
          )}
          <button className="btn btn-small" onClick={() => void window.api.snipReveal()}>
            Open folder
          </button>
          {sign && naming === null && (
            <label className="snip-card-sign" title={sign.name ? 'Put my name on my work: in this snip’s name and the next ones (also in Settings)' : 'Type your name in Settings → My name first'}>
              <input type="checkbox" checked={sign.on} disabled={!sign.name} onChange={(e) => void switchSign(e.target.checked)} />
              My name
            </label>
          )}
        </div>
      </div>
      <button className="icon-btn snip-card-close" aria-label="Close" title="Close" onClick={() => void window.api.snipClose()}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  )
}
