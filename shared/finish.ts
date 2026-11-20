/**
 * A theme's finish: how its surfaces are drawn. "flat" (every theme by default) adds nothing. "gloss" is the
 * Frutiger Aero look of the Aero theme: a sky-to-grass background with soft bubbles, glass cards and dialogs,
 * and glossy buttons and pills with a light top half. It is extra CSS that only the theme wearing it gets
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
  // White highlight strengths: top shine, glass edge, glass fill.
  const shine = dark ? 18 : 75
  const edge = dark ? 14 : 70
  const glass = dark ? 88 : 84
  const hi = (p: number) => `color-mix(in srgb, white ${p}%, transparent)`
  const grass = 'oklch(from var(--accent) l c calc(h - 95))'
  const bubble = (x: string, y: string, r: number) =>
    `radial-gradient(circle at ${x} ${y}, ${hi(dark ? 10 : 55)} 0, ${hi(dark ? 3 : 12)} ${r * 0.7}px, ${hi(dark ? 12 : 60)} ${r}px, transparent ${r + 1.5}px)`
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
    `html:root{--aero-shine:${hi(shine)};--aero-edge:${hi(edge)};--aero-glow:color-mix(in srgb, var(--accent) ${dark ? 30 : 22}%, transparent)}`,
    // Sky at the top, the theme background in the middle, a hint of grass at the bottom, with bubbles.
    `html:root body{background:${[
      bubble('8%', '78%', 38), bubble('14%', '88%', 16), bubble('92%', '22%', 30), bubble('86%', '12%', 12), bubble('70%', '92%', 22),
      `radial-gradient(ellipse 70% 45% at 20% -5%, ${hi(dark ? 8 : 70)}, transparent 70%)`,
      `radial-gradient(ellipse 90% 35% at 50% 112%, color-mix(in srgb, ${grass} ${dark ? 30 : 45}%, transparent), transparent 75%)`,
      `linear-gradient(180deg, color-mix(in srgb, var(--accent) ${dark ? 20 : 38}%, var(--bg)) 0%, var(--bg) 45%, var(--bg) 70%, color-mix(in srgb, ${grass} ${dark ? 12 : 22}%, var(--bg)) 100%)`
    ].join(',')};background-attachment:fixed}`,
    // Glass: cards, dialogs and popovers.
    `html:root .card,html:root .dialog{background:linear-gradient(180deg, color-mix(in srgb, white ${dark ? 4 : 30}%, var(--surface)) 0%, color-mix(in srgb, var(--surface) ${glass}%, transparent) 60%);backdrop-filter:blur(14px) saturate(1.35);border-color:color-mix(in srgb, var(--aero-edge) 55%, var(--border));box-shadow:inset 0 1px 0 var(--aero-shine),0 6px 20px var(--aero-glow)}`,
    `html:root .card-clickable:hover{border-color:var(--accent);box-shadow:inset 0 1px 0 var(--aero-shine),0 8px 26px color-mix(in srgb, var(--accent) ${dark ? 40 : 34}%, transparent)}`,
    `html:root .dialog-backdrop{background:color-mix(in srgb, var(--accent) 18%, rgba(0,0,0,.45));backdrop-filter:blur(3px)}`,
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
