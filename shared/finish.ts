/**
 * A theme's finish: how its surfaces are drawn. "flat" (every theme by default) adds nothing. "gloss" is the
 * Frutiger Aero look of the Aero theme: a deep sky with light rays, water arcs, a green hill and glossy bubbles;
 * see-through glass cards and dialogs (strong blur, a diagonal shine streak, a bright top edge, water glow at the
 * bottom); and one glass capsule for buttons and pills. It is extra CSS that only the theme wearing it gets
 * (`themeCss` appends it), so every other theme's stylesheet stays exactly as it is.
 * Every colour comes from the theme tokens (grass is the accent turned toward green), so colour edits and the
 * time of day reach it. On a dark scheme the white highlights are much weaker.
 */

export type Finish = 'flat' | 'gloss'
export const FINISHES: Finish[] = ['flat', 'gloss']

export const isFinish = (value: unknown): value is Finish => FINISHES.includes(value as Finish)

export function finishCss(finish: Finish | undefined, scheme: 'dark' | 'light'): string {
  if (finish !== 'gloss') return ''
  const dark = scheme === 'dark'
  const hi = (p: number) => `color-mix(in srgb, white ${p}%, transparent)`
  const tint = (color: string, p: number) => `color-mix(in srgb, ${color} ${p}%, transparent)`
  const grass = 'oklch(from var(--accent) l c calc(h - 95))'
  const aqua = 'oklch(from var(--accent) calc(l + 0.12) c h)'
  /** A soap bubble: clear middle, a bright rim, and a shine spot at its top left. */
  const bubble = (x: string, y: string, r: number) => [
    `radial-gradient(ellipse ${Math.round(r * 0.42)}px ${Math.round(r * 0.28)}px at calc(${x} - ${Math.round(r * 0.38)}px) calc(${y} - ${Math.round(r * 0.42)}px), ${hi(dark ? 30 : 85)}, transparent)`,
    `radial-gradient(circle ${r}px at ${x} ${y}, ${hi(dark ? 2 : 8)} 0, ${tint(aqua, dark ? 8 : 14)} 72%, ${hi(dark ? 30 : 75)} 93%, ${hi(dark ? 8 : 25)} 98%, transparent 100%)`
  ]
  /** A thin bright arc, like a ripple of light on water. */
  const arc = (w: number, h: number, x: string, y: string, color: string) =>
    `radial-gradient(ellipse ${w}% ${h}% at ${x} ${y}, transparent 58%, ${color} 60%, transparent 63.5%)`
  /**
   * The Aero glass capsule every control shares (buttons, pills, the segmented control): a white gloss on the
   * top half with a sharp edge, the colour below lit by a glow rising from the bottom, a dark accent outline and
   * a thin white inner line. Only how much accent is in the base changes between kinds.
   */
  const capsule = (base: string, glow: number) =>
    `background:linear-gradient(180deg, ${hi(dark ? 30 : 78)} 0%, ${hi(dark ? 12 : 36)} 48%, transparent 50%),` +
    `radial-gradient(ellipse 85% 75% at 50% 120%, color-mix(in srgb, oklch(from var(--accent) calc(l + 0.18) c h) ${glow}%, transparent), transparent 72%),` +
    `linear-gradient(180deg, ${base} 0%, color-mix(in srgb, black ${dark ? 14 : 5}%, ${base}) 55%, ${base} 100%);` +
    `border:1px solid color-mix(in srgb, black ${dark ? 25 : 30}%, var(--accent));` +
    `box-shadow:inset 0 1px 0 ${hi(dark ? 45 : 90)},inset 0 0 0 1px ${hi(dark ? 8 : 30)},0 1px 3px color-mix(in srgb, black ${dark ? 40 : 18}%, transparent);` +
    `text-shadow:${dark ? '0 1px 2px rgba(0,0,0,.55)' : `0 1px 0 ${hi(70)}`}`
  /** Pale aqua glass for every plain control, stronger for a selected one, full accent for primary. */
  const plain = `color-mix(in srgb, var(--accent) ${dark ? 34 : 20}%, ${dark ? 'var(--surface)' : 'white'})`
  const picked = `color-mix(in srgb, var(--accent) ${dark ? 55 : 42}%, ${dark ? 'var(--surface)' : 'white'})`


  return [
    `html:root{--aero-shine:${hi(dark ? 18 : 75)};--aero-glow:${tint('var(--accent)', dark ? 30 : 26)}}`,
    // The sky: saturated at the top, a sun glow at the top left, water arcs and a green hill at the bottom, bubbles.
    `html:root body{background:${[
      ...bubble('9%', '74%', 46), ...bubble('15%', '87%', 18), ...bubble('91%', '24%', 38), ...bubble('85%', '11%', 14), ...bubble('68%', '90%', 26), ...bubble('40%', '96%', 11),
      arc(150, 70, '15%', '118%', hi(dark ? 12 : 55)),
      arc(120, 55, '85%', '122%', tint(aqua, dark ? 28 : 60)),
      arc(170, 60, '50%', '135%', hi(dark ? 8 : 40)),
      `radial-gradient(ellipse 70% 26% at 78% 108%, color-mix(in srgb, white ${dark ? 0 : 25}%, ${grass}) 0, ${tint(grass, dark ? 35 : 75)} 55%, transparent 72%)`,
      `radial-gradient(ellipse 55% 40% at 12% -8%, ${hi(dark ? 10 : 85)}, transparent 70%)`,
      `linear-gradient(180deg, color-mix(in srgb, var(--accent) ${dark ? 30 : 72}%, var(--bg)) 0%, color-mix(in srgb, var(--accent) ${dark ? 12 : 30}%, var(--bg)) 45%, var(--bg) 80%, color-mix(in srgb, ${grass} ${dark ? 14 : 30}%, var(--bg)) 100%)`
    ].join(',')};background-attachment:fixed}`,
    // Light rays from the sun at the top left, fading out.
    `html:root body::before{content:'';position:fixed;inset:0;z-index:-1;pointer-events:none;background:repeating-conic-gradient(from 95deg at 8% -12%, ${hi(dark ? 4 : 22)} 0deg 2.5deg, transparent 2.5deg 8deg);mask-image:radial-gradient(ellipse 80% 70% at 8% -12%, black, transparent 75%)}`,
    // Glass: see-through panels with a strong blur, a diagonal shine streak, a bright top edge and water glow below.
    `html:root .card:not(.zen),html:root .dialog{background:${[
      `linear-gradient(115deg, ${hi(dark ? 12 : 45)} 0%, ${hi(dark ? 4 : 14)} 36%, transparent 36.3%)`,
      `linear-gradient(180deg, ${hi(dark ? 12 : 50)} 0, transparent 32px)`,
      `linear-gradient(0deg, ${tint(aqua, dark ? 22 : 24)} 0, transparent 50%)`,
      tint('var(--surface)', dark ? 58 : 50)
    ].join(',')};backdrop-filter:blur(18px) saturate(1.8);border:1px solid ${hi(dark ? 20 : 80)};box-shadow:inset 0 1px 0 ${hi(dark ? 35 : 95)},inset 0 0 18px ${hi(dark ? 4 : 30)},inset 0 -14px 22px -14px ${tint(aqua, dark ? 45 : 60)},0 10px 30px ${tint('oklch(from var(--accent) calc(l - 0.25) c h)', dark ? 45 : 28)}}`,
    // Dialogs are read longest: a little more glass in them.
    `html:root .dialog{background-color:${tint('var(--surface)', dark ? 80 : 74)}}`,
    `html:root .card h2,html:root .home-calendar{text-shadow:${dark ? `0 0 12px ${tint(aqua, 35)}` : `0 1px 0 ${hi(80)}, 0 0 10px ${hi(70)}`}}`,
    `html:root .card-clickable:not(.zen):hover{border-color:${hi(dark ? 40 : 100)};box-shadow:inset 0 1px 0 ${hi(dark ? 45 : 100)},inset 0 0 24px ${hi(dark ? 8 : 45)},inset 0 -16px 26px -14px ${tint(aqua, dark ? 65 : 80)},0 0 0 1px var(--aero-glow),0 12px 34px var(--aero-glow)}`,
    // The zen day panel keeps its own fill (the scene must read through it) and gets the glass shine and edges.
    `html:root .zen-panel{background-image:linear-gradient(115deg, ${hi(dark ? 10 : 30)} 0%, ${hi(dark ? 3 : 8)} 36%, transparent 36.3%);border-color:${hi(dark ? 20 : 60)};box-shadow:inset 0 1px 0 ${hi(dark ? 35 : 80)},inset 0 -14px 22px -14px ${tint(aqua, dark ? 45 : 50)},0 10px 30px rgba(0,0,0,.25)}`,
    // The calendar: see-through glass columns under a frosted day row; today glows; the now line is lit.
    `html:root .week-column{background-color:${tint('var(--surface-2)', dark ? 45 : 40)}}`,
    `html:root .week-column.off{background-color:${tint('var(--surface-2)', dark ? 20 : 15)}}`,
    `html:root .week-column.today{background-color:${tint(aqua, dark ? 14 : 22)};box-shadow:inset 0 0 0 1px ${tint(aqua, dark ? 55 : 70)},inset 0 0 18px ${tint(aqua, dark ? 25 : 35)}}`,
    `html:root .week-day,html:root .week-corner{background:${tint('var(--surface)', dark ? 78 : 72)};backdrop-filter:blur(12px) saturate(1.6)}`,
    `html:root .week-now{border-top-color:${aqua};box-shadow:0 0 8px ${tint(aqua, 80)}}`,
    `html:root .week-now-dot{background:${aqua};box-shadow:0 0 6px ${aqua},inset 0 1px 1px ${hi(80)}}`,
    // Blocks keep their palette colour, with a glass gloss over it: a shine at the top, a light rim and a glow
    // from below. A halo in the block's own colour keeps its ink readable over the shine.
    `html:root .block:not(.cancelled){background-image:linear-gradient(180deg, ${hi(dark ? 26 : 40)} 0, ${hi(dark ? 8 : 12)} min(45%, 16px), transparent calc(min(45%, 16px) + 1px)),linear-gradient(0deg, ${hi(dark ? 10 : 22)} 0, transparent min(50%, 14px));box-shadow:inset 0 1px 0 ${hi(dark ? 35 : 65)},inset 0 0 0 1px ${hi(dark ? 8 : 18)},0 1px 3px color-mix(in srgb, black ${dark ? 35 : 14}%, transparent)}`,
    `html:root .block:not(.cancelled) .block-body{text-shadow:0 0 3px var(--block-color),0 0 1px var(--block-color)}`,
    `html:root .block.past{background-image:linear-gradient(180deg, ${hi(dark ? 10 : 22)} 0, transparent min(45%, 16px));box-shadow:none}`,
    `html:root .block.past .block-body{text-shadow:none}`,
    `html:root .block:not(.cancelled):hover{filter:brightness(1.06) saturate(1.1);box-shadow:inset 0 1px 0 ${hi(dark ? 45 : 80)},0 0 10px color-mix(in srgb, var(--block-color) 70%, transparent)}`,
    `html:root .dialog-backdrop{background:color-mix(in srgb, var(--accent) 18%, rgba(0,0,0,.4));backdrop-filter:blur(4px)}`,
    // One glass capsule for buttons, pills and the segmented control; icon buttons wear it on hover.
    `html:root .btn:not(.btn-ghost),html:root .pill,html:root .segmented button.active,html:root .icon-btn:hover:not(:disabled){${capsule(plain, dark ? 55 : 70)}}`,
    `html:root .btn.btn-selected{${capsule(picked, dark ? 70 : 80)};color:var(--text)}`,
    `html:root .btn-primary:not(.btn-ghost){${capsule('var(--accent)', 90)};color:var(--accent-ink);text-shadow:0 1px 0 ${hi(dark ? 25 : 55)}}`,
    `html:root .btn:not(.btn-ghost):hover:not(:disabled){filter:brightness(1.07) saturate(1.1);box-shadow:inset 0 1px 0 ${hi(dark ? 45 : 90)},0 0 10px var(--aero-glow),0 0 0 1px var(--aero-glow)}`,
    `html:root .btn:not(.btn-ghost):active:not(:disabled){filter:brightness(0.94)}`,
    // The segmented track is recessed: no gloss, a shadow inside; its active button is the raised capsule.
    `html:root .segmented{background:color-mix(in srgb, var(--accent) ${dark ? 14 : 8}%, var(--surface-2));border-color:color-mix(in srgb, black ${dark ? 20 : 12}%, var(--border));box-shadow:inset 0 1px 3px color-mix(in srgb, black ${dark ? 45 : 16}%, transparent)}`,
    `html:root .segmented button.active{color:var(--text)}`,
    `html:root .app-title{text-shadow:0 1px 0 var(--aero-shine),0 0 18px var(--aero-glow)}`
  ].join('\n') + '\n'
}
