import { useEffect, useRef } from 'react'

/** While `open`, a press outside the `inside` elements, Esc, or scrolling outside them calls `close` (popover menus). */
export function useDismiss(open: boolean, inside: React.RefObject<HTMLElement | null>[], close: () => void): void {
  const latest = useRef({ inside, close })
  latest.current = { inside, close }
  useEffect(() => {
    if (!open) return
    const within = (target: EventTarget | null) => target instanceof Node && latest.current.inside.some((ref) => ref.current?.contains(target))
    const press = (e: Event) => !within(e.target) && latest.current.close()
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      latest.current.close()
    }
    window.addEventListener('mousedown', press)
    window.addEventListener('keydown', key, true)
    window.addEventListener('scroll', press, true)
    return () => {
      window.removeEventListener('mousedown', press)
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('scroll', press, true)
    }
  }, [open])
}
