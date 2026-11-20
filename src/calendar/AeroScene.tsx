import { useEffect, useMemo, useRef } from 'react'
import type { ZenScene } from '../../shared/types'
import type { AeroColors } from '../../shared/aeroZen'
import type { SkyBodies } from '../../shared/zen'
import { grasslandScene } from './aero/grassland'
import { stageFor, type AeroScene as Scene } from './aero/paint'
import { aeroPondScene } from './aero/pond'
import { underwaterScene } from './aero/underwater'

const FRAMES_PER_SECOND = 30
/** A long pause, like a window that was hidden, doesn't make the koi jump. */
const LONGEST_FRAME = 0.25
/** Smooth art doesn't need every screen pixel: this keeps big windows light on the computer. */
const MOST_PIXELS_PER_DOT = 1.25

function makeScene(scene: ZenScene): Scene {
  if (scene === 'koi') return aeroPondScene()
  if (scene === 'mountain') return underwaterScene()
  return grasslandScene()
}

/**
 * The zen scene of the Aero theme (only there: shared/finish.ts), smooth and glossy instead of pixel art.
 * Forest is a grassland hill, Mountains is underwater, Koi is glossy water seen from above. It fills the card from
 * the bottom left like the pixel scenes, or mirrored from the bottom right.
 */
export function AeroScene({ scene, minute, clock, colors, sky, flipped = false }: { scene: ZenScene; minute: number; clock: number; colors: AeroColors; sky: SkyBodies; flipped?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawer = useMemo(() => makeScene(scene), [scene])
  const latest = useRef({ minute, clock, colors, sky })
  latest.current = { minute, clock, colors, sky }
  const redrawStill = useRef<(() => void) | null>(null)

  useEffect(() => {
    const element = canvas.current
    const holder = element?.parentElement
    const context = element?.getContext('2d')
    if (!element || !holder || !context) return

    const fit = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, MOST_PIXELS_PER_DOT)
      const w = Math.max(1, Math.round(holder.clientWidth * ratio))
      const h = Math.max(1, Math.round(holder.clientHeight * ratio))
      if (element.width === w && element.height === h) return
      element.width = w
      element.height = h
      element.style.width = `${holder.clientWidth}px`
      element.style.height = `${holder.clientHeight}px`
    }

    const start = performance.now()
    const paint = (time: number, seconds: number) => {
      const { minute, clock, colors, sky } = latest.current
      context.save()
      drawer.draw(stageFor(context, element.width, element.height), colors, minute, (time - start) / 1000, seconds, clock, sky)
      context.restore()
    }

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    fit()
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
        if (time - last < 1000 / FRAMES_PER_SECOND - 2) return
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

  return <canvas ref={canvas} className={`zen-scene aero${flipped ? ' flipped' : ''}`} aria-hidden="true" />
}
