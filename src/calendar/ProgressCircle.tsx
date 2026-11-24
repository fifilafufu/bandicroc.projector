import { useEffect, useRef, useState } from 'react'
import type { LateChoice } from '../../shared/classes'
import { progressState, type Progress, type ProgressState } from '../../shared/lessons'
import { OnPage } from '../components/OnPage'
import { CloseIcon } from '../components/icons'
import { DidTimes } from './DidTimes'
import { timeLabel, wallDate } from '../../shared/clock'

const DISC = 'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Z'
/** Cut out of the disc, so the check shows whatever is behind it. */
const CHECK = 'M4.1 8.3 5.4 7l1.7 1.7L10.7 5.1 12 6.4l-4.9 4.9Z'
const LEFT_HALF = 'M8 1.8a6.2 6.2 0 0 0 0 12.4Z'

/** "24 Nov, 13:05" on the app's clock (its time zone and 12/24-hour). */
const when = (iso: string) => {
  const at = wallDate(iso)
  return `${at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${timeLabel(at.getHours() * 60 + at.getMinutes())}`
}


function hint(state: ProgressState, { startedAt, doneAt }: Progress, late: boolean): string {
  if (state === 'done') return `Done ${when(doneAt!)}. Click to start over.`
  if (late) return `${state === 'started' ? `Started ${when(startedAt!)}. ` : ''}It's over: click to say how it went.`
  if (state === 'started') return `Started ${when(startedAt!)}. Click to mark done.`
  return 'Not started. Click to start.'
}

/**
 * Empty ring, half full, or full with a check. A click moves it on. On a block that is already over (`late`, with
 * `planned` its times) and not done, a click asks instead: done as planned, done at other times, or it didn't happen
 * (`skippable`: only where a block can be cancelled).
 */
export function ProgressCircle({
  progress,
  name,
  onClick,
  late,
  onLate
}: {
  progress: Progress
  name: string
  onClick: () => void
  /** The block is over: its planned times and whether it can be cancelled. */
  late?: { from: number; to: number; skippable: boolean }
  onLate?: (choice: LateChoice) => void
}) {
  const state = progressState(progress)
  const asks = !!late && !!onLate && state !== 'done'
  const text = hint(state, progress, asks)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState<{ left: number; top: number; times: boolean } | null>(null)

  // A click elsewhere, Esc or scrolling closes the choice.
  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(null)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(null)
    }
    const scroll = (e: Event) => !(e.target instanceof Node && menu.current?.contains(e.target)) && setOpen(null)
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', key, true)
    window.addEventListener('scroll', scroll, true)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('scroll', scroll, true)
    }
  }, [open])

  const choose = (choice: LateChoice) => {
    setOpen(null)
    onLate!(choice)
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className={`progress-circle ${state}`}
        title={text}
        aria-label={`${name}: ${text}`}
        aria-haspopup={asks ? 'menu' : undefined}
        aria-expanded={asks ? !!open : undefined}
        onClick={(e) => {
          e.stopPropagation()
          if (!asks) return onClick()
          if (open) return setOpen(null)
          const r = e.currentTarget.getBoundingClientRect()
          // Under the circle, kept inside the window.
          setOpen({ left: Math.max(8, Math.min(r.right - 220, window.innerWidth - 268)), top: Math.min(r.bottom + 6, window.innerHeight - 150), times: false })
        }}
        // On a block, a press here isn't a drag, and clicks don't open the block.
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          {state === 'done' ? (
            <path fillRule="evenodd" d={`${DISC}${CHECK}`} />
          ) : (
            <>
              <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
              {state === 'started' && <path d={LEFT_HALF} />}
            </>
          )}
        </svg>
      </button>
      {open && late && (
        <OnPage>
          <div
            ref={menu}
            className="late-menu"
            role="menu"
            aria-label={`How ${name} went`}
            style={{ left: open.left, top: open.top }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            {open.times ? (
              <DidTimes from={late.from} to={late.to} onSave={(from, to) => choose({ kind: 'times', from, to })} onCancel={() => setOpen({ ...open, times: false })} />
            ) : (
              <>
                <button type="button" role="menuitem" autoFocus onClick={() => choose({ kind: 'planned' })}>
                  <CheckMark /> Done as planned
                </button>
                <button type="button" role="menuitem" onClick={() => setOpen({ ...open, times: true })}>
                  <ClockMark /> Done at other times…
                </button>
                {late.skippable && (
                  <button type="button" role="menuitem" onClick={() => choose({ kind: 'skipped' })}>
                    <CloseIcon /> Didn’t happen
                  </button>
                )}
              </>
            )}
          </div>
        </OnPage>
      )}
    </>
  )
}

const CheckMark = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)
const ClockMark = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
)
