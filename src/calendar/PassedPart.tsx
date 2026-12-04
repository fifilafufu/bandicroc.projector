/** The part of a block that is over, from its top down to the now line (all of it once it has ended), in the block's
 *  passed colour (.block-passed); drawn under its breaks, which grey down to the same line themselves (BreakBands). */
export function PassedPart({ share }: { share: number }) {
  if (share <= 0) return null
  return <span className="block-passed" aria-hidden style={{ height: `${share * 100}%` }} />
}

/** The now line's minute for a block's breaks: none before it starts, Infinity once it has ended. */
export function passedMinute(share: number, start: number, end: number): number | undefined {
  if (share <= 0) return undefined
  return share >= 1 ? Infinity : start + share * (end - start)
}
