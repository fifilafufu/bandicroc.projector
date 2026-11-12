import { useEffect, useRef } from 'react'
import { CloseIcon } from './icons'

/** `onBack`, when given, is what Esc and a click outside do instead of closing (the × still closes). */
export function Dialog({ title, onClose, onBack, children, className }: { title: string; onClose: () => void; onBack?: () => void; children: React.ReactNode; className?: string }) {
  const dismiss = onBack ?? onClose
  const backdrop = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Only the dialog on top closes, not the one under it.
      const open = document.querySelectorAll('.dialog-backdrop')
      if (e.key === 'Escape' && open[open.length - 1] === backdrop.current) dismiss()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dismiss])

  return (
    <div ref={backdrop} className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && dismiss()}>
      <div className={className ? `dialog ${className}` : 'dialog'} role="dialog" aria-modal="true" aria-label={title}>
        <div className="dialog-head">
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Close" title="Close (Esc)" onClick={onClose} autoFocus>
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
