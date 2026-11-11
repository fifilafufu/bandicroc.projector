import type { SceneColors } from '../../../shared/zen'
import type { Raster, View } from './raster'

/** A scene draws one frame at a time. It keeps what doesn't move, and redraws that only when the minute or size changes. */
export interface PixelScene {
  /**
   * `t` is seconds since the scene started, `dt` seconds since the last frame (0 when standing still),
   * `minute` the time of day in minutes from midnight.
   */
  draw(r: Raster, view: View, colors: SceneColors, minute: number, t: number, dt: number): void
}
