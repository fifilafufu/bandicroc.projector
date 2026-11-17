/** A small image is exported bigger, so its marks stay as sharp as they look on screen: its long side at least this. */
const MIN_EXPORT_SIDE = 2000
/** But never more than this many times its own size. */
const MAX_UPSCALE = 16

/** How many times bigger an image of this size is exported (1 for an image that's big enough already). */
export function exportScale(width: number, height: number): number {
  const longest = Math.max(width, height, 1)
  return Math.min(MAX_UPSCALE, Math.max(1, Math.ceil(MIN_EXPORT_SIDE / longest)))
}
