import { koiAsleep, skyBody, skyPhase } from '../../shared/zen'
import { ZenKoi } from './ZenKoi'

const WIDTH = 1200
const HEIGHT = 800

const STARS = [
  [70, 60], [160, 150], [240, 40], [320, 210], [410, 90], [480, 260], [560, 50], [640, 170], [710, 300], [780, 80],
  [860, 210], [930, 40], [1010, 140], [1090, 70], [1150, 240], [120, 300], [290, 340], [530, 360], [760, 380], [1000, 330]
]

const CLOUDS = [
  { y: 470, scale: 0.9, seconds: 170, delay: -40 },
  { y: 440, scale: 0.6, seconds: 230, delay: -150 },
  { y: 495, scale: 0.5, seconds: 280, delay: -230 },
  { y: 455, scale: 0.75, seconds: 200, delay: -95 }
]

const PINES = [
  [46, 742, 1.3], [104, 728, 1], [160, 752, 1.5], [232, 752, 1.05], [292, 778, 1.2], [20, 790, 1.6]
]

const RIPPLES = [
  [420, 676, 90], [610, 694, 130], [820, 672, 70], [980, 704, 110], [520, 762, 80], [740, 780, 140], [1080, 742, 90], [900, 790, 70]
]

function Pine({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-20 0 L0 -44 L20 0 Z M-16 -24 L0 -62 L16 -24 Z M-11 -46 L0 -78 L11 -46 Z" />
    </g>
  )
}

/** A quiet lake in flat shapes, drawn for the time of day it really is. Only the clouds, stars, water and koi move. */
export function ZenScene({ minute }: { minute: number }) {
  const { body, x, y } = skyBody(minute)
  const night = skyPhase(minute) === 'night'
  return (
    <svg className="zen-scene" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMinYMax slice" aria-hidden="true">
      <rect className="zen-fill-sky" width={WIDTH} height={HEIGHT} />
      <rect className="zen-fill-low" y="500" width={WIDTH} height="300" opacity="0.45" />
      <rect className="zen-fill-low" y="550" width={WIDTH} height="250" opacity="0.6" />
      {night && (
        <g className="zen-stars">
          {STARS.map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r={i % 3 === 0 ? 2.2 : 1.5} style={{ animationDelay: `${-(i % 7) * 1.1}s` }} />
          ))}
        </g>
      )}
      <g className="zen-body" data-body={body} style={{ transform: `translate(${x * WIDTH}px, ${y * HEIGHT}px)` }}>
        {body === 'sun' ? (
          <>
            <circle className="zen-fill-light" r="104" opacity="0.1" />
            <circle className="zen-fill-light" r="78" opacity="0.2" />
            <circle className="zen-fill-light" r="46" />
          </>
        ) : (
          <>
            <circle className="zen-fill-light" r="70" opacity="0.08" />
            <circle className="zen-fill-light" r="34" />
            <circle className="zen-fill-sky" cx="14" cy="-8" r="29" />
          </>
        )}
      </g>
      {CLOUDS.map(({ y, scale, seconds, delay }, i) => (
        <g key={i} className="zen-cloud" style={{ animationDuration: `${seconds}s`, animationDelay: `${delay}s` }}>
          <g className="zen-fill-cloud" transform={`translate(0 ${y}) scale(${scale})`}>
            <rect x="-120" y="-16" width="240" height="32" rx="16" />
            <rect x="-70" y="-40" width="130" height="40" rx="20" />
            <rect x="-10" y="-28" width="90" height="30" rx="15" />
          </g>
        </g>
      ))}
      <path className="zen-fill-far" d="M0 560 C150 500 300 520 450 545 S760 490 900 520 S1120 560 1200 530 V800 H0 Z" />
      <path className="zen-fill-mid" d="M0 620 C180 570 340 610 520 625 S860 580 1010 610 S1160 640 1200 620 V800 H0 Z" />
      <rect className="zen-fill-water" y="648" width={WIDTH} height="152" />
      <ZenKoi asleep={koiAsleep(minute)} />
      <g className="zen-ripples">
        {RIPPLES.map(([x, y, length], i) => (
          <rect key={i} x={x} y={y} width={length} height="3" rx="1.5" style={{ animationDelay: `${-(i % 5) * 1.7}s` }} />
        ))}
      </g>
      <path className="zen-fill-near" d="M0 800 V716 C110 698 250 724 370 760 S540 800 610 800 Z" />
      <g className="zen-fill-near">
        {PINES.map(([x, y, scale], i) => (
          <Pine key={i} x={x} y={y} scale={scale} />
        ))}
      </g>
    </svg>
  )
}
