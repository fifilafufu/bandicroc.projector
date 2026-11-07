import { koiAsleep, skyBody } from '../../shared/zen'
import { ZenKoi } from './ZenKoi'

const WIDTH = 1200
const HEIGHT = 800

/** x, y, radius, turned by, with a flower. */
const LILIES: [number, number, number, number, boolean][] = [
  [110, 500, 46, 20, false], [60, 610, 34, 140, true], [180, 450, 30, 250, false], [90, 745, 46, 300, true], [340, 770, 30, 60, false],
  [510, 500, 34, 200, false], [470, 625, 44, 95, true], [350, 645, 28, 330, false], [690, 470, 44, 30, true], [755, 575, 34, 170, false],
  [690, 715, 50, 280, false], [790, 745, 30, 110, true], [560, 770, 34, 15, false], [500, 200, 42, 210, false], [620, 300, 34, 75, true],
  [760, 170, 46, 320, false], [900, 260, 36, 130, false], [880, 500, 40, 40, true], [930, 650, 36, 190, false], [1060, 530, 44, 260, false],
  [1120, 710, 40, 80, true], [1060, 150, 42, 355, true]
]

const SHADES: [number, number, number, number][] = [
  [260, 610, 300, 150], [800, 300, 260, 170], [1020, 640, 230, 150], [560, 760, 240, 90]
]

const RINGS: [number, number, number][] = [
  [280, 560, 0], [620, 590, -3.5], [150, 680, -6], [430, 470, -8.5], [800, 620, -11]
]

const PETALS = [0, 45, 90, 135, 180, 225, 270, 315]

/** A round leaf with a notch cut out of it, towards the right. */
const padPath = (r: number) => `M0 0 L${r * 0.98} ${-r * 0.2} A${r} ${r} 0 1 0 ${r * 0.98} ${r * 0.2} Z`

function Lily({ x, y, r, turn, flower, index }: { x: number; y: number; r: number; turn: number; flower: boolean; index: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="zen-lily" style={{ animationDelay: `${-(index % 7) * 2.1}s` }}>
        <g transform={`rotate(${turn})`}>
          <path className="zen-pad" d={padPath(r)} />
          <path className="zen-pad-vein" d={`M0 0 L${-r * 0.8} 0 M0 0 L${-r * 0.5} ${-r * 0.62} M0 0 L${-r * 0.5} ${r * 0.62} M0 0 L${r * 0.2} ${-r * 0.78} M0 0 L${r * 0.2} ${r * 0.78}`} />
        </g>
        {flower && (
          <g>
            {PETALS.map((angle) => (
              <ellipse key={angle} className="zen-petal" transform={`rotate(${angle}) translate(${r * 0.3} 0)`} rx={r * 0.3} ry={r * 0.13} />
            ))}
            {PETALS.filter((_, i) => i % 2 === 0).map((angle) => (
              <ellipse key={angle} className="zen-petal zen-petal-inner" transform={`rotate(${angle + 22}) translate(${r * 0.17} 0)`} rx={r * 0.18} ry={r * 0.09} />
            ))}
            <circle className="zen-heart" r={r * 0.1} />
          </g>
        )}
      </g>
    </g>
  )
}

/** Water seen from above, with water lilies and koi that swim under them. Follows the time of day too. */
export function ZenPond({ minute }: { minute: number }) {
  const { x, y } = skyBody(minute)
  return (
    <svg className="zen-scene" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMinYMax slice" aria-hidden="true">
      <rect className="zen-fill-sky" width={WIDTH} height={HEIGHT} />
      {SHADES.map(([cx, cy, rx, ry], i) => (
        <ellipse key={i} className="zen-fill-deep" cx={cx} cy={cy} rx={rx} ry={ry} />
      ))}
      <g className="zen-body" style={{ transform: `translate(${x * WIDTH}px, ${y * HEIGHT}px)` }}>
        <circle className="zen-reflection" r="70" />
        <circle className="zen-reflection" r="42" />
      </g>
      {RINGS.map(([cx, cy, delay], i) => (
        <circle key={i} className="zen-ring" cx={cx} cy={cy} r="60" style={{ animationDelay: `${delay}s` }} />
      ))}
      <ZenKoi asleep={koiAsleep(minute)} />
      {LILIES.map(([x, y, r, turn, flower], i) => (
        <Lily key={i} x={x} y={y} r={r} turn={turn} flower={flower} index={i} />
      ))}
    </svg>
  )
}
