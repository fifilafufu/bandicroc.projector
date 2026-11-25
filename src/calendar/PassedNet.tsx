import { useId } from 'react'

/**
 * Passed time's net: plain vector lines at -45°, all the same width and the same distance apart, drawn as one SVG
 * pattern over the grid, the blocks and their breaks. Sized and placed by the class and style it is given.
 */
export function PassedNet({ className, style }: { className: string; style: React.CSSProperties }) {
  const id = `passed-net-${useId().replace(/:/g, '')}`
  return (
    <svg className={`${className} past-net`} style={style} aria-hidden="true">
      <defs>
        <pattern id={id} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="9" stroke="currentColor" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}
