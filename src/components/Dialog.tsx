import { useRef } from 'react'
import { useWindowKeys } from '../app/keys'
import { CloseIcon } from './icons'
import { OnPage } from './OnPage'

/**
 * `onBack`, when given, is what Esc and a click outside do instead of closing (the × still closes); `head`, more in the
 * header under the title (the name of what is open). Drawn on the page itself, so a glass panel it is opened from
 * can't move or cut it (see `OnPage`).
 */
export function Dialog({
  title,
  onClose,
  onBack,
  children,
  className,
  head
}: {
  title: string
  onClose: () => void
  onBack?: () => void
  children: React.ReactNode
  className?: string
  head?: React.ReactNode
}) {
  const dismiss = onBack ?? onClose
  const backdrop = useRef<HTMLDivElement>(null)
  useWindowKeys((e) => {
    // Only the dialog on top closes, not the one under it.
    const open = document.querySelectorAll('.dialog-backdrop')
    if (e.key === 'Escape' && open[open.length - 1] === backdrop.current) dismiss()
  })

  return (
    <OnPage>
      <div ref={backdrop} className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && dismiss()}>
        <div className={className ? `dialog ${className}` : 'dialog'} role="dialog" aria-modal="true" aria-label={title}>
          <div className="dialog-head">
            {head ? (
              <div className="dialog-head-text">
                <h2>{title}</h2>
                {head}
              </div>
            ) : (
              <h2>{title}</h2>
            )}
            <button className="icon-btn" aria-label="Close" title="Close (Esc)" onClick={onClose} autoFocus>
              <CloseIcon />
            </button>
          </div>
          {children}
        </div>
      </div>
    </OnPage>
  )
}
