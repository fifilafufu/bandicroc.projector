import { useEffect, useRef, useState } from 'react'
import { OnPage } from './OnPage'

/**
 * A small "?" in place of a grey helper sentence: hovering or focusing it shows the text, a click keeps it open until
 * the next click, Esc or a click elsewhere. Warnings stay as text on the page; only explanations go here.
 */
export function Help({ children, label = 'More about this' }: { children: React.ReactNode; label?: string }) {
  const button = useRef<HTMLButtonElement>(null)
  const [hover, setHover] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [place, setPlace] = useState<{ left: number; top: number; up: boolean } | null>(null)
  const open = hover || pinned

  // Under the ?, or above it near the bottom of the window, kept inside the window.
  useEffect(() => {
    if (!open || !button.current) return setPlace(null)
    const r = button.current.getBoundingClientRect()
    const up = window.innerHeight - r.bottom < 160
    setPlace({ left: Math.max(8, Math.min(r.left - 12, window.innerWidth - 300)), top: up ? r.top - 6 : r.bottom + 6, up })
  }, [open])

  useEffect(() => {
    if (!pinned) return
    const close = (e: Event) => !button.current?.contains(e.target as Node) && setPinned(false)
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Only the help closes, not the dialog it is in.
      e.stopPropagation()
      setPinned(false)
    }
    const scroll = () => setPinned(false)
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', key, true)
    window.addEventListener('scroll', scroll, true)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('scroll', scroll, true)
    }
  }, [pinned])

  return (
    <>
      <button
        ref={button}
        type="button"
        className={`help-btn${pinned ? ' pinned' : ''}`}
        aria-label={label}
        aria-expanded={open}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setPinned(!pinned)
        }}
      >
        ?
      </button>
      {open && place && (
        <OnPage>
          <span className="help-pop" role="tooltip" style={{ left: place.left, ...(place.up ? { bottom: window.innerHeight - place.top } : { top: place.top }) }}>
            {children}
          </span>
        </OnPage>
      )}
    </>
  )
}
