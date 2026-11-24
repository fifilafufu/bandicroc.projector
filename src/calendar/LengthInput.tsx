import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DAY_MINUTES, parseLength } from '../../shared/blocks'
import { OnPage } from '../components/OnPage'

export const LENGTHS = [15, 20, 30, 45, 60, 90, 120, 135, 150, 180, 240, 480]

export function lengthLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  if (hours === 0) return `${minutes} minutes`
  if (minutes % 60 !== 0) return `${hours}h ${minutes % 60} minutes`
  return hours === 1 ? '1 hour' : `${hours} hours`
}

/**
 * How long something takes, typed in any way ("40", "1,5h", "2h 40m", "2:40") or picked from a list of usual lengths
 * (the ▾ button or Alt+Down; the list always shows every choice, whatever is typed).
 * It changes on Enter, on leaving the box or on picking a choice; something it can't read goes back to the length there was.
 */
export function LengthInput({
  value,
  onChange,
  max = DAY_MINUTES,
  label = 'How long',
  choices = LENGTHS
}: {
  value: number
  onChange: (minutes: number) => void
  max?: number
  label?: string
  choices?: number[]
}) {
  const [text, setText] = useState(lengthLabel(value))
  const [wrong, setWrong] = useState(false)
  const [open, setOpen] = useState(false)
  const [place, setPlace] = useState<{ left: number; top: number; width: number; up: boolean } | null>(null)
  const box = useRef<HTMLSpanElement>(null)
  const list = useRef<HTMLSpanElement>(null)
  /** In the box or its list (the list is drawn on the page, outside the box). */
  const ours = (node: Node | null) => !!node && (!!box.current?.contains(node) || !!list.current?.contains(node))
  useEffect(() => setText(lengthLabel(value)), [value])
  const shown = choices.filter((m) => m <= max)

  /** Takes the typed length. `keep`: leave a wrong one in the box, marked, instead of going back. */
  const take = (typed: string, keep: boolean) => {
    const minutes = parseLength(typed)
    if (minutes === null || minutes > max) {
      setWrong(keep)
      if (!keep) setText(lengthLabel(value))
      return
    }
    setWrong(false)
    setText(lengthLabel(minutes))
    if (minutes !== value) onChange(minutes)
  }
  const input = useRef<HTMLInputElement>(null)
  const takeRef = useRef(() => {})
  takeRef.current = () => take(text, false)
  const pick = (minutes: number) => {
    setOpen(false)
    take(lengthLabel(minutes), false)
  }

  // The list floats over the dialog (fixed), below the box, or above it when there's no room below.
  useLayoutEffect(() => {
    if (!open || !box.current) return
    const r = box.current.getBoundingClientRect()
    const up = window.innerHeight - r.bottom < 240 && r.top > window.innerHeight - r.bottom
    setPlace({ left: r.left, top: up ? r.top - 4 : r.bottom + 4, width: Math.max(r.width, 160), up })
  }, [open])
  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (ours(e.target as Node)) return
      setOpen(false)
      // Focus may have left the box for the list; what was typed is taken now.
      if (document.activeElement !== input.current) takeRef.current()
    }
    const closeOnScroll = (e: Event) => {
      if (!(e.target instanceof Element && e.target.closest('.length-list'))) setOpen(false)
    }
    window.addEventListener('mousedown', close)
    window.addEventListener('scroll', closeOnScroll, true)
    window.addEventListener('resize', closeOnScroll)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('scroll', closeOnScroll, true)
      window.removeEventListener('resize', closeOnScroll)
    }
  }, [open])

  return (
    <span className="length-box" ref={box}>
      <input
        ref={input}
        className={`input length-input${wrong ? ' wrong' : ''}`}
        value={text}
        aria-label={label}
        aria-invalid={wrong}
        aria-expanded={open}
        title="Type a length such as 40, 1,5h or 2h 40m, or pick one"
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          setText(e.target.value)
          setWrong(false)
        }}
        onBlur={(e) => {
          if (!ours(e.relatedTarget as Node)) take(text, false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && (e.altKey || !open)) {
            e.preventDefault()
            setOpen(true)
          } else if (e.key === 'Escape' && open) {
            e.preventDefault()
            e.stopPropagation()
            setOpen(false)
          } else if (e.key === 'Enter') {
            e.preventDefault()
            setOpen(false)
            take(text, true)
          }
        }}
      />
      <button className="length-toggle" type="button" tabIndex={-1} aria-label={`Pick ${label.toLowerCase()}`} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && place && (
        <OnPage>
          <span
            ref={list}
            className="length-list"
            role="listbox"
            aria-label={label}
            style={{ left: place.left, width: place.width, ...(place.up ? { bottom: window.innerHeight - place.top } : { top: place.top }) }}
          >
            {shown.map((m) => (
              <button
                key={m}
                type="button"
                role="option"
                aria-selected={m === value}
                className={m === value ? 'selected' : ''}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation()
                    setOpen(false)
                  }
                }}
                onClick={() => pick(m)}
              >
                {lengthLabel(m)}
              </button>
            ))}
            <span className="length-list-hint">Or type your own, such as 1h 20m</span>
          </span>
        </OnPage>
      )}
    </span>
  )
}
