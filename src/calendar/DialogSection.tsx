import { useState, type ReactNode } from 'react'

const STORE_KEY = 'block-dialog-sections'

function readOpen(): Record<string, boolean> {
  try {
    const value = JSON.parse(localStorage.getItem(STORE_KEY) ?? '{}')
    return value && typeof value === 'object' ? value : {}
  } catch {
    return {}
  }
}

/**
 * Which sections of a dialog are open, remembered between openings. `defaults` says how each starts the first time;
 * with `allOpen` (a tour that needs to point inside them) every section shows, without changing what's remembered.
 */
export function useSections(defaults: Record<string, boolean>, allOpen = false) {
  const [open, setOpen] = useState<Record<string, boolean>>(() => ({ ...defaults, ...readOpen() }))
  const isOpen = (id: string) => allOpen || open[id] !== false
  const toggle = (id: string) => {
    const next = { ...open, [id]: !isOpen(id) }
    setOpen(next)
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(next))
    } catch {
      // Not remembered this time; the dialog works the same.
    }
  }
  return { isOpen, toggle }
}

/** A part of a dialog under a heading that folds open and closed. Folded, the heading shows a short summary of what's set inside. */
export function DialogSection({ title, summary, open, onToggle, tour, children }: { title: ReactNode; summary?: string; open: boolean; onToggle: () => void; tour?: string; children: ReactNode }) {
  return (
    <section className={`dialog-section${open ? ' open' : ''}`} data-tour={tour}>
      <button type="button" className="dialog-section-head" aria-expanded={open} onClick={onToggle}>
        <svg className="dialog-section-chevron" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="dialog-section-title">{title}</span>
        {!open && summary && <span className="dialog-section-summary">{summary}</span>}
      </button>
      {open && <div className="dialog-section-body">{children}</div>}
    </section>
  )
}
