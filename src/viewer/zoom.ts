// Pure pan/zoom maths for the image viewer (and later the PDF viewer and test-mode overlay).
// `scale` 1 = actual pixels. `x`, `y` = where the image's top-left corner sits inside the stage, in screen px.

export interface View {
  scale: number
  x: number
  y: number
}

export interface Size {
  width: number
  height: number
}

export const MIN_ZOOM = 0.25
export const MAX_ZOOM = 4
/** One click of + / −. */
export const ZOOM_STEP = 1.25

/** Fits the whole image in the stage, never enlarging past 100%. */
export function fitScale(image: Size, stage: Size): number {
  if (!image.width || !image.height || !stage.width || !stage.height) return 1
  return Math.min(stage.width / image.width, stage.height / image.height, 1)
}

/** Smallest allowed zoom: 25%, or less if that's what it takes to fit a very large image. */
export const minScale = (image: Size, stage: Size): number => Math.min(MIN_ZOOM, fitScale(image, stage))

export const clampScale = (scale: number, image: Size, stage: Size): number =>
  Math.min(MAX_ZOOM, Math.max(minScale(image, stage), scale))

/**
 * On an axis where the image is bigger than the stage, keeps the stage covered (no empty gap).
 * Where it's smaller: centred, or with `centre` false just kept fully on screen
 * (so zooming in near an edge doesn't shift the spot under the mouse).
 */
function clampAxis(pos: number, length: number, stageLength: number, centre: boolean): number {
  if (length <= stageLength) return centre ? (stageLength - length) / 2 : Math.min(stageLength - length, Math.max(0, pos))
  return Math.min(0, Math.max(stageLength - length, pos))
}

export function clampView(view: View, image: Size, stage: Size, centre = true): View {
  const scale = clampScale(view.scale, image, stage)
  return {
    scale,
    x: clampAxis(view.x, image.width * scale, stage.width, centre),
    y: clampAxis(view.y, image.height * scale, stage.height, centre)
  }
}

export const fitView = (image: Size, stage: Size): View => clampView({ scale: fitScale(image, stage), x: 0, y: 0 }, image, stage)

/** Zooms to `scale`, keeping the image point under (px, py) — e.g. the mouse — where it is. Zooming out re-centres a small image. */
export function zoomAt(view: View, scale: number, px: number, py: number, image: Size, stage: Size): View {
  const next = clampScale(scale, image, stage)
  const ix = (px - view.x) / view.scale
  const iy = (py - view.y) / view.scale
  return clampView({ scale: next, x: px - ix * next, y: py - iy * next }, image, stage, next < view.scale)
}

export const panBy = (view: View, dx: number, dy: number, image: Size, stage: Size): View =>
  clampView({ scale: view.scale, x: view.x + dx, y: view.y + dy }, image, stage, false)
