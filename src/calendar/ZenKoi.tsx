import { memo, useEffect, useLayoutEffect, useRef } from 'react'
import { KOI_BEDS, koiSpot, koiSpotApart, koiStep, type Koi } from '../../shared/zen'

/** A new place to swim to, once a koi is this close. */
const ARRIVED = 18
/** A long pause, like a window that was hidden, doesn't make them jump. */
const LONGEST_FRAME = 0.1
/** Seen up close in the pond, so they're bigger than their drawing, and cover a bit more ground for it. */
const CLOSE_UP = 1.7
const CLOSE_UP_PACE = 1.4

const KOI = [
  { body: '#f4efe6', spots: [['#e2572b', 12, -1, 8, 5], ['#e2572b', -8, 2, 7, 4]], size: 1.1, pace: 0.9 },
  { body: '#ee7f2f', spots: [['#f7c97a', 4, 0, 9, 3]], size: 0.95, pace: 1 },
  { body: '#f2c14e', spots: [['#f8e3a4', -4, 0, 10, 3]], size: 0.85, pace: 0.8 },
  { body: '#f4efe6', spots: [['#23252b', 8, 2, 6, 4], ['#e2572b', -6, -2, 8, 4]], size: 1, pace: 0.7 },
  { body: '#2b2d36', spots: [['#f2f0ea', 9, 0, 6, 4], ['#f2f0ea', -10, 1, 5, 3]], size: 0.9, pace: 1.1 }
] as const

const transformOf = ({ x, y, heading }: Koi, size: number) => `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((heading * 180) / Math.PI).toFixed(1)}) scale(${size * CLOSE_UP})`

function Fish({ body, spots }: { body: string; spots: readonly (readonly [string, number, number, number, number])[] }) {
  return (
    <>
      <ellipse className="zen-koi-shadow" cx="3" cy="5" rx="27" ry="9" />
      <g transform="translate(-23 0)">
        <path className="zen-koi-tail" fill={body} d="M0 0 C-6 -3 -14 -9 -20 -9 C-17 -4 -16 -1 -15 0 C-16 1 -17 4 -20 9 C-14 9 -6 3 0 0 Z" />
      </g>
      <g transform="translate(9 -8)">
        <path className="zen-koi-fin" fill={body} opacity="0.85" d="M0 0 C-4 -8 -11 -9 -14 -6 C-12 -3 -6 -1 0 0 Z" />
      </g>
      <g transform="translate(9 8) scale(1 -1)">
        <path className="zen-koi-fin" fill={body} opacity="0.85" d="M0 0 C-4 -8 -11 -9 -14 -6 C-12 -3 -6 -1 0 0 Z" />
      </g>
      <path fill={body} d="M26 0 C22 -9 8 -11 -6 -8 C-14 -6 -20 -3 -24 0 C-20 3 -14 6 -6 8 C8 11 22 9 26 0 Z" />
      {spots.map(([color, cx, cy, rx, ry], i) => (
        <ellipse key={i} fill={color} cx={cx} cy={cy} rx={rx} ry={ry} />
      ))}
      <circle className="zen-koi-eye" cx="19" cy="-4" r="1" />
      <circle className="zen-koi-eye" cx="19" cy="4" r="1" />
    </>
  )
}

/** Koi seen from above. They swim from spot to spot, and at night they go to their beds and lie still. */
export const ZenKoi = memo(function ZenKoi({ asleep }: { asleep: boolean }) {
  const fish = useRef<(SVGGElement | null)[]>([])
  const sleeping = useRef(asleep)
  sleeping.current = asleep
  const koi = useRef<Koi[]>([])
  const targets = useRef<{ x: number; y: number }[]>([])

  // Before the first paint, so they don't all start in one corner.
  useLayoutEffect(() => {
    const spread = () => KOI.reduce<{ x: number; y: number }[]>((spots) => [...spots, spots.length ? koiSpotApart(spots, Math.random) : koiSpot(Math.random)], [])
    const starts = spread()
    koi.current = KOI.map((_, i) => ({ ...(asleep ? KOI_BEDS[i] : starts[i]), heading: Math.random() * 2 * Math.PI, speed: 0 }))
    targets.current = spread()
    koi.current.forEach((k, i) => fish.current[i]?.setAttribute('transform', transformOf(k, KOI[i].size)))
    // Only the first time: after that they swim to where they should be.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Standing still, but still in bed at night.
      koi.current.forEach((k, i) => {
        const at = { ...k, ...(asleep ? KOI_BEDS[i] : targets.current[i]) }
        fish.current[i]?.setAttribute('transform', transformOf(at, KOI[i].size))
      })
      return
    }
    let frame = 0
    let last = performance.now()
    const swim = (time: number) => {
      const seconds = Math.min((time - last) / 1000, LONGEST_FRAME)
      last = time
      koi.current = koi.current.map((k, i) => {
        const target = sleeping.current ? KOI_BEDS[i] : targets.current[i]
        const next = koiStep(k, target, seconds, KOI[i].pace * CLOSE_UP_PACE)
        if (!sleeping.current && Math.hypot(target.x - next.x, target.y - next.y) < ARRIVED) targets.current[i] = koiSpotApart(targets.current.filter((_, other) => other !== i), Math.random)
        fish.current[i]?.setAttribute('transform', transformOf(next, KOI[i].size))
        return next
      })
      frame = requestAnimationFrame(swim)
    }
    frame = requestAnimationFrame(swim)
    return () => cancelAnimationFrame(frame)
  }, [asleep])

  return (
    <g className={`zen-koi${asleep ? ' asleep' : ''}`}>
      {KOI.map(({ body, spots }, i) => (
        <g
          key={i}
          data-koi={i}
          ref={(g) => {
            fish.current[i] = g
          }}
        >
          <Fish body={body} spots={spots} />
        </g>
      ))}
      {asleep && (
        <g className="zen-koi-zs">
          <text x="372" y="500">z</text>
          <text x="392" y="482" style={{ fontSize: 22 }}>z</text>
          <text x="416" y="460" style={{ fontSize: 28 }}>z</text>
        </g>
      )}
    </g>
  )
})
