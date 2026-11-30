import { useLayoutEffect, useRef } from 'react'

/** Sent on the window when the calendar's now line moves (WeekGrid, ZenDay). */
export const NOW_MOVED = 'bandicroc-now-moved'

/** How tall the now line's outline is in a block (the 2px line and 2px each side; `.has-now .block::before`). */
const NOW_BAND = 6

const FULL = '0'
const NO_TIME = '1'
const ONLY_EMOJI = '2'
/** How much room a block needs above its first break for its name to go there (one line of text and the padding). */
const LINE = 18
/** The same on a block too low for two lines, where name and time share one 14px line with no padding. */
const SHORT_LINE = 14
/** Lower than this, a block shows its name and time on one line (the container query in components.css). */
const SHORT_BLOCK = 32

/**
 * The name and time of a block. When they don't fit whole, the block is generalised as on a map: first the topic goes
 * (`data-topic="off"`), then the time, then the name, and the emoji stays (`data-fit` on the body, read by the styles).
 * A name with no emoji stays, cut short.
 */
export function BlockBody({ children }: { children: React.ReactNode }) {
  const body = useRef<HTMLDivElement>(null)
  /** What was last measured: the text and the block's size. The same again needs no new look. */
  const measured = useRef('')
  const measure = useRef(() => {})

  measure.current = () => {
    const el = body.current
    const block = el?.parentElement
    if (!el || !block) return
    const breaks = [...block.querySelectorAll<HTMLElement>(':scope > .block-break')]
    const tail = block.querySelector<HTMLElement>(':scope > .block-done-early')
    // Where the now line crosses this block (its band's top, from the block's top), if it is on this view.
    const nowBand = block.closest('.has-now') ? parseFloat(getComputedStyle(block, '::before').top) : NaN
    const now = `${el.textContent}|${nowBand}|${block.offsetWidth}x${block.offsetHeight}|${breaks.map((b) => `${b.offsetTop}+${b.offsetHeight}`).join(',')}|${tail ? `${tail.offsetTop}:${tail.textContent}` : ''}`
    if (now === measured.current) return
    measured.current = now
    const box = block.getBoundingClientRect()
    // The name and time go in the first free space of the block: above the first break, or, when a break starts at the
    // very top (a meal shown as a break), below it and any break right after it, so a band never sits on them.
    // With no free line anywhere, they use the whole block and the bands they cross keep their own text quiet.
    const bands = breaks.map((b) => b.getBoundingClientRect()).sort((a, b) => a.top - b.top)
    const line = block.offsetHeight < SHORT_BLOCK ? SHORT_LINE : LINE
    let from = box.top
    for (const b of bands) {
      if (b.top - from >= line) break
      from = Math.max(from, b.bottom)
    }
    const nextBreak = Math.min(box.bottom, ...bands.filter((b) => b.top >= from - 1).map((b) => b.top))
    const free = nextBreak - from >= line
    const shift = free ? Math.round(from - box.top) : 0
    if (shift > 0) block.style.setProperty('--text-top', `${shift}px`)
    else block.style.removeProperty('--text-top')
    // The body ends where the next break starts, so a one-line block centres its name in the free space, not on a band.
    if (free && nextBreak < box.bottom - 1) block.style.setProperty('--text-room', `${Math.round(nextBreak - box.top)}px`)
    else block.style.removeProperty('--text-room')
    const bottom = free ? nextBreak : box.bottom
    const fits = () => {
      const inside = (part: Element | null) => {
        if (!part) return true
        const r = part.getBoundingClientRect()
        // Not shown at all counts as fitting; shown, it has to be whole and inside the block.
        if (r.width === 0 && r.height === 0) return true
        return r.left >= box.left - 1 && r.right <= box.right + 1 && r.top >= box.top - 1 && r.bottom <= bottom + 1 && part.scrollWidth <= part.clientWidth + 1
      }
      return inside(el.querySelector('.block-title')) && inside(el.querySelector('.block-time'))
    }
    const settle = () => {
      el.dataset.fit = FULL
      delete el.dataset.topic
      if (fits()) return
      // From here on the topic is left out: a block's own name says more in a small space.
      const hasTopic = !!el.querySelector('.block-topic')
      el.dataset.topic = 'off'
      for (const level of hasTopic ? [FULL, NO_TIME, ONLY_EMOJI] : [NO_TIME, ONLY_EMOJI]) {
        el.dataset.fit = level
        if (fits()) return
      }
    }
    settle()
    // The now line's outline crossing the name: when there is room, the name, time and tick circle move down to just
    // under it, so the line never cuts through the name; with no room they stay and the outline covers what it crosses.
    const title = el.querySelector('.block-title')?.getBoundingClientRect()
    if (!Number.isNaN(nowBand) && title && title.height > 0) {
      const bandTop = box.top + block.clientTop + nowBand
      const bandBottom = bandTop + NOW_BAND
      const pushed = Math.ceil(bandBottom - box.top)
      if (title.top < bandBottom && title.bottom > bandTop && pushed > shift && bottom - (box.top + pushed) >= line) {
        block.style.setProperty('--text-top', `${pushed}px`)
        settle()
      }
    }
    // A break whose band the name or time still crosses moves its time to the right, and only when even that would
    // run into them does it leave out its text, so the two never print over each other.
    const text = [...el.querySelectorAll('.block-title .block-icon, .block-title .block-name, .block-time')]
      .flatMap((part) => [...part.getClientRects()])
      .filter((r) => r.height > 0 && r.width > 0)
    const overlaps = (a: DOMRect, r: DOMRect) => a.top < r.bottom - 1 && a.bottom > r.top + 1 && a.left < r.right - 1 && a.right > r.left + 1
    for (const b of breaks) {
      delete b.dataset.covered
      if (!text.some((t) => overlaps(t, b.getBoundingClientRect()))) continue
      b.dataset.covered = ''
      const label = b.querySelector('.block-break-label')?.getBoundingClientRect()
      if (label && text.some((t) => overlaps(t, label))) b.dataset.covered = 'full'
    }
    // The time the now line's band passes through is left out (the name and tick circle stay) (the band is 6px: the line and 2px each side).
    for (const part of block.querySelectorAll<HTMLElement>(':scope > .block-body .block-time')) {
      delete part.dataset.underNow
      if (Number.isNaN(nowBand)) continue
      const r = part.getBoundingClientRect()
      const top = box.top + block.clientTop + nowBand
      if (r.height > 0 && r.top < top + NOW_BAND && r.bottom > top) part.dataset.underNow = ''
    }
    // The "done early" label never prints over the name or time either: it first drops to the bottom of the block,
    // and when even there it would touch them, it is left out (the tooltip still says it).
    if (tail) {
      delete tail.dataset.covered
      const label = () => tail.querySelector('.block-done-early-label')?.getBoundingClientRect()
      const hits = () => {
        const r = label()
        return !!r && r.height > 0 && text.some((t) => overlaps(t, r))
      }
      if (hits()) {
        tail.dataset.covered = ''
        if (hits()) tail.dataset.covered = 'full'
      }
    }
  }

  // After every render (the text may have changed), whenever the block changes size, and when a font has loaded.
  useLayoutEffect(() => measure.current())
  useLayoutEffect(() => {
    const block = body.current?.parentElement
    if (!block) return
    const watcher = new ResizeObserver(() => measure.current())
    watcher.observe(block)
    // A font that arrives later changes how wide the same text is.
    const again = () => {
      measured.current = ''
      measure.current()
    }
    document.fonts.addEventListener('loadingdone', again)
    // The now line moves every minute without the block changing: look again where it crosses.
    window.addEventListener(NOW_MOVED, again)
    void document.fonts.ready.then(again)
    return () => {
      watcher.disconnect()
      document.fonts.removeEventListener('loadingdone', again)
      window.removeEventListener(NOW_MOVED, again)
    }
  }, [])

  return (
    <div className="block-body" ref={body}>
      {children}
    </div>
  )
}
