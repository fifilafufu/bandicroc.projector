import { useEffect, useMemo, useRef } from 'react'
import type { ZenScene } from '../../shared/types'
import type { SceneColors } from '../../shared/zen'
import { cafeScene } from './pixel/cafe'
import { forestScene } from './pixel/forest'
import { mountainScene } from './pixel/mountain'
import { parkScene } from './pixel/park'
import { pondScene } from './pixel/pond'
import { Raster, viewFor, type View } from './pixel/raster'
import type { PixelScene as Scene } from './pixel/scene'
import { streetScene } from './pixel/street'

/** About this many art pixels across the card, whatever its size. */
const PIXELS_ACROSS = 320
const FRAMES_PER_SECOND = 12
/** A long pause, like a window that was hidden, doesn't make the koi jump. */
const LONGEST_FRAME = 0.25

function makeScene(scene: ZenScene): Scene {
  if (scene === 'koi') return pondScene()
  if (scene === 'mountain') return mountainScene()
  if (scene === 'park') return parkScene()
  if (scene === 'cafe') return cafeScene()
  if (scene === 'street') return streetScene()
  return forestScene()
}

/**
 * A zen scene in pixel art. It's drawn small on a canvas and scaled up by a whole number of screen pixels,
 * so every art pixel is the same size and stays sharp. It fills the card from the bottom left.
 */
export function PixelScene({ scene, minute, colors }: { scene: ZenScene; minute: number; colors: SceneColors }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawer = useMemo(() => makeScene(scene), [scene])
  const latest = useRef({ minute, colors })
  latest.current = { minute, colors }
  /** Draws once more right away. Only needed when standing still: otherwise the next frame shows the change. */
  const redrawStill = useRef<(() => void) | null>(null)

  useEffect(() => {
    const element = canvas.current
    const holder = element?.parentElement
    const context = element?.getContext('2d')
    if (!element || !holder || !context) return
    let raster: Raster | null = null
    let view: View | null = null
    let image: ImageData | null = null

    const fit = () => {
      const ratio = window.devicePixelRatio || 1
      const across = holder.clientWidth * ratio
      const size = Math.max(2, Math.round(across / PIXELS_ACROSS))
      const w = Math.max(1, Math.ceil(across / size))
      const h = Math.max(1, Math.ceil((holder.clientHeight * ratio) / size))
      if (raster && raster.w === w && raster.h === h) return
      element.width = w
      element.height = h
      element.style.width = `${(w * size) / ratio}px`
      element.style.height = `${(h * size) / ratio}px`
      raster = new Raster(w, h)
      view = viewFor(w, h)
      image = context.createImageData(w, h)
    }

    const start = performance.now()
    const paint = (time: number, seconds: number) => {
      if (!raster || !view || !image) return
      drawer.draw(raster, view, latest.current.colors, latest.current.minute, (time - start) / 1000, seconds)
      image.data.set(raster.data)
      context.putImageData(image, 0, 0)
    }

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    fit()
    // Standing still, the koi are simply where they're going. Moving, they start where they are.
    paint(start, still ? 0 : 0.001)
    redrawStill.current = still ? () => paint(start, 0) : null
    const observer = new ResizeObserver(() => {
      fit()
      paint(still ? start : performance.now(), still ? 0 : 0.001)
    })
    observer.observe(holder)

    let frame = 0
    let last = start
    if (!still) {
      const tick = (time: number) => {
        frame = requestAnimationFrame(tick)
        if (time - last < 1000 / FRAMES_PER_SECOND) return
        const seconds = Math.min((time - last) / 1000, LONGEST_FRAME)
        last = time
        paint(time, seconds)
      }
      frame = requestAnimationFrame(tick)
    }
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      redrawStill.current = null
    }
  }, [drawer])

  useEffect(() => {
    redrawStill.current?.()
  }, [minute, colors])

  return <canvas ref={canvas} className="zen-scene" aria-hidden="true" />
}
