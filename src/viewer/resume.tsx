// Coming back to a file: the place it was left at (reopened after the app closes on it), and Done at its end.
import { useEffect, useRef } from 'react'

/** What a viewer needs to reopen at the same place and to offer Done at the end. */
export interface Resume {
  /** Where to open, as a share of the file's length (0 top, 1 bottom). */
  startAt?: number
  /** Where the file is now, told as it is scrolled. */
  onPosition?: (at: number) => void
  /** Done at the end of the file: what it does, in a line, and the action. */
  done?: { note: string; onDone: () => void }
}

/** How often the place is told while scrolling, at most. */
const TELL_MS = 700

/**
 * Opens a scrolling view at `startAt` once it is laid out (`ready`), after the first fit has settled, and tells its
 * place as it scrolls.
 */
export function useScrollResume(scrollRef: React.RefObject<HTMLElement | null>, ready: boolean, { startAt, onPosition }: Resume): void {
  const restored = useRef(false)
  useEffect(() => {
    const box = scrollRef.current
    if (!ready || !box || restored.current) return
    restored.current = true
    if (!startAt) return
    // After the page is fitted to the window (a frame or two), so the place is measured on the final layout.
    const timer = setTimeout(() => {
      box.scrollTop = startAt * Math.max(0, box.scrollHeight - box.clientHeight)
    }, 250)
    return () => clearTimeout(timer)
  }, [ready, startAt, scrollRef])

  const tell = useRef(onPosition)
  tell.current = onPosition
  useEffect(() => {
    const box = scrollRef.current
    if (!ready || !box) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const onScroll = () => {
      if (timer) return
      timer = setTimeout(() => {
        timer = undefined
        const room = box.scrollHeight - box.clientHeight
        tell.current?.(room > 0 ? Math.min(1, box.scrollTop / room) : 0)
      }, TELL_MS)
    }
    box.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      box.removeEventListener('scroll', onScroll)
      clearTimeout(timer)
    }
  }, [ready, scrollRef])
}

/** At the end of the file, after the last page: Done, with what it does. */
export function DoneAtEnd({ done }: { done: Resume['done'] }) {
  if (!done) return null
  return (
    <div className="viewer-done">
      <button className="btn btn-primary" onClick={done.onDone}>
        Done
      </button>
      <span className="helper">{done.note}</span>
    </div>
  )
}
