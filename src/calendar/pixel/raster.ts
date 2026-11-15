import { bayer, hexRgb, type Rgb } from '../../../shared/pixel'

/**
 * The scenes are laid out in these units and fill the card anchored bottom left, like an SVG with "xMinYMax slice",
 * but at least SCENE_SHOWN units of height always show: on a wider card the land goes on to the right instead.
 */
export const SCENE_WIDTH = 1200
export const SCENE_HEIGHT = 800
export const SCENE_SHOWN = 600

/** How scene units land on the pixels of the canvas. */
export interface View {
  w: number
  h: number
  /** Pixels per scene unit. */
  s: number
}

export function viewFor(w: number, h: number): View {
  return { w, h, s: Math.max(h / SCENE_HEIGHT, Math.min(w / SCENE_WIDTH, h / SCENE_SHOWN)) }
}

/** How many scene units across the scene spans: SCENE_WIDTH, or more on a wide card. */
export const sceneSpan = (view: View): number => Math.max(SCENE_WIDTH, view.w / view.s)

/** Where a picture that repeats every SCENE_WIDTH units shows again across a wide scene: 0, 1200, 2400… */
export const repeats = (view: View): number[] => Array.from({ length: Math.ceil(sceneSpan(view) / SCENE_WIDTH) }, (_, k) => k * SCENE_WIDTH)

export const px = (view: View, x: number) => x * view.s
export const py = (view: View, y: number) => view.h - (SCENE_HEIGHT - y) * view.s
/** Back from a pixel to scene units. */
export const unitX = (view: View, x: number) => x / view.s
export const unitY = (view: View, y: number) => SCENE_HEIGHT - (view.h - y) / view.s

export type Palette<K extends string = string> = Record<K, Rgb>

export function paletteOf<K extends string>(colors: Record<K, string>): Palette<K> {
  return Object.fromEntries(Object.entries(colors).map(([key, hex]) => [key, hexRgb(hex as string)])) as Palette<K>
}

export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

/** A picture as plain RGBA pixels. A layer uses alpha 0 for "nothing here". */
export class Raster {
  readonly data: Uint8ClampedArray

  constructor(
    readonly w: number,
    readonly h: number
  ) {
    this.data = new Uint8ClampedArray(w * h * 4)
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h
  }

  set(x: number, y: number, [r, g, b]: Rgb): void {
    if (!this.inside(x, y)) return
    const i = (y * this.w + x) * 4
    this.data[i] = r
    this.data[i + 1] = g
    this.data[i + 2] = b
    this.data[i + 3] = 255
  }

  get(x: number, y: number): Rgb {
    const cx = Math.min(this.w - 1, Math.max(0, x))
    const cy = Math.min(this.h - 1, Math.max(0, y))
    const i = (cy * this.w + cx) * 4
    return [this.data[i], this.data[i + 1], this.data[i + 2]]
  }

  has(x: number, y: number): boolean {
    return this.inside(x, y) && this.data[(y * this.w + x) * 4 + 3] > 0
  }

  /** The colour blended over what's there, `amount` from 0 up to 1. */
  blend(x: number, y: number, color: Rgb, amount: number): void {
    if (!this.inside(x, y)) return
    this.set(x, y, mix(this.get(x, y), color, amount))
  }

  /** Pixel-art transparency: the pixel is painted or left, following the dither pattern. */
  dither(x: number, y: number, color: Rgb, amount: number): void {
    if (amount > bayer(x, y)) this.set(x, y, color)
  }

  clear(): void {
    this.data.fill(0)
  }

  /** Paints the painted pixels of a layer of the same size over this one. */
  over(layer: Raster): void {
    const from = layer.data
    const to = this.data
    for (let i = 0; i < from.length; i += 4) {
      if (from[i + 3] === 0) continue
      to[i] = from[i]
      to[i + 1] = from[i + 1]
      to[i + 2] = from[i + 2]
      to[i + 3] = 255
    }
  }

  /** A filled circle, centred on a pixel. */
  disc(cx: number, cy: number, r: number, color: Rgb, skip?: (x: number, y: number) => boolean): void {
    const x0 = Math.floor(cx - r)
    const y0 = Math.floor(cy - r)
    for (let y = y0; y <= cy + r; y++) {
      for (let x = x0; x <= cx + r; x++) {
        const dx = x + 0.5 - cx
        const dy = y + 0.5 - cy
        if (dx * dx + dy * dy <= r * r && !skip?.(x, y)) this.set(x, y, color)
      }
    }
  }

  /** A ring one pixel wide, painted only where the dither lets `amount` through. */
  ring(cx: number, cy: number, r: number, color: Rgb, amount: number): void {
    if (r < 1) return
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) {
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
        if (Math.abs(d - r) < 0.55) this.dither(x, y, color, amount)
      }
    }
  }
}

/** A tiny bitmap: one string per row, "#" is painted, blended in by `amount`. Each of its pixels is `size` pixels big. */
export function glyph(r: Raster, x: number, y: number, rows: string[], color: Rgb, amount = 1, size = 1): void {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== '#') continue
      for (let b = 0; b < size; b++) for (let a = 0; a < size; a++) r.blend(Math.round(x) + i * size + a, Math.round(y) + j * size + b, color, amount)
    }
  })
}
