import { useLayoutEffect, useRef } from 'react'
import { useWindowKeys } from '../app/keys'
import { CloseIcon } from './icons'
import { OnPage } from './OnPage'

/**
 * `onBack`, when given, is what Esc and a click outside do instead of closing (the × still closes); `head`, more in the
 * header under the title (the name of what is open). Drawn on the page itself, so a glass panel it is opened from
 * can't move or cut it (see `OnPage`). `steady`: centred as it opens, then held there, so what opens or closes inside
 * it grows or shrinks it at the bottom and nothing jumps; `steady="top"`: always at the same place near the top of the
 * window, whatever it shows, for a dialog whose height changes a lot (Time).
 */
/** Where a `steady="top"` dialog's top edge sits: this share of the window height down. */
const TOP_SHARE = 0.06

export function Dialog({
  title,
  onClose,
  onBack,
  children,
  className,
  head,
  steady = false
}: {
  title: string
  onClose: () => void
  onBack?: () => void
  children: React.ReactNode
  className?: string
  head?: React.ReactNode
  steady?: boolean | 'top'
}) {
  const dismiss = onBack ?? onClose
  const backdrop = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  // Steady: the top is worked out once, from the height it opens at (again only when the window changes size).
  useLayoutEffect(() => {
    if (!steady) return
    const place = () => {
      const outer = backdrop.current
      const inner = box.current
      if (!outer || !inner) return
      inner.style.maxHeight = ''
      const top = steady === 'top' ? Math.max(16, Math.round(window.innerHeight * TOP_SHARE)) : Math.max(16, Math.round((window.innerHeight - inner.offsetHeight) / 2))
      outer.style.paddingTop = `${top}px`
      inner.style.maxHeight = `${window.innerHeight - top - 16}px`
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [steady])
  useWindowKeys((e) => {
    // Only the dialog on top closes, not the one under it.
    const open = document.querySelectorAll('.dialog-backdrop')
    if (e.key === 'Escape' && open[open.length - 1] === backdrop.current) dismiss()
  })

  return (
    <OnPage>
      <div ref={backdrop} className={steady ? 'dialog-backdrop steady' : 'dialog-backdrop'} onMouseDown={(e) => e.target === e.currentTarget && dismiss()}>
        <div ref={box} className={className ? `dialog ${className}` : 'dialog'} role="dialog" aria-modal="true" aria-label={title}>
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
