import { useEffect, useRef } from 'react'
import { ChevronDownIcon, ChevronUpIcon, CloseIcon, SearchIcon } from '../components/icons'

interface Props {
  query: string
  onQuery: (query: string) => void
  /** How many finds, and which one is on screen (from 0). */
  count: number
  current: number
  /** Still reading the pages: the count can grow. */
  searching: boolean
  /** Bumped by each Ctrl+F, to put the cursor back in the box. */
  focusKey: number
  onStep: (by: 1 | -1) => void
  onClose: () => void
}

/** Ctrl+F in a PDF: a box in the top right corner with the count, previous and next. */
export function FindBar({ query, onQuery, count, current, searching, focusKey, onStep, onClose }: Props) {
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [focusKey])

  const status = !query.trim() ? '' : count ? `${current + 1} / ${count}${searching ? '…' : ''}` : searching ? 'Searching…' : 'Not found'

  return (
    <div className="find-bar overlay" role="search">
      <label className="search-box find-box">
        <SearchIcon />
        <input
          ref={input}
          className="search-input"
          placeholder="Find in this file"
          aria-label="Find in this file"
          value={query}
          spellCheck={false}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onStep(e.shiftKey ? -1 : 1)
            } else if (e.key === 'Escape') {
              // Esc closes the box only; it doesn't also go back from the file.
              e.nativeEvent.stopPropagation()
              onClose()
            }
          }}
        />
      </label>
      <span className="find-count" aria-live="polite">
        {status}
      </span>
      <button className="overlay-btn" onClick={() => onStep(-1)} disabled={!count} title="Previous (Shift+Enter)" aria-label="Previous">
        <ChevronUpIcon />
      </button>
      <button className="overlay-btn" onClick={() => onStep(1)} disabled={!count} title="Next (Enter)" aria-label="Next">
        <ChevronDownIcon />
      </button>
      <button className="overlay-btn" onClick={onClose} title="Close (Esc)" aria-label="Close search">
        <CloseIcon />
      </button>
    </div>
  )
}
