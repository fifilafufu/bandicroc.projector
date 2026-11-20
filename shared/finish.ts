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
  const glossOver = (base: string) =>
    `linear-gradient(180deg, color-mix(in srgb, white ${dark ? 14 : 62}%, ${base}) 0%, color-mix(in srgb, white ${dark ? 6 : 22}%, ${base}) 48%, ${base} 52%, color-mix(in srgb, black ${dark ? 18 : 6}%, ${base}) 100%)`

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
    // Glossy buttons, pills and the segmented control: a light top half over the colour.
    `html:root .btn:not(.btn-ghost),html:root .pill,html:root .segmented{background:${glossOver('var(--surface-2)')};box-shadow:inset 0 1px 0 var(--aero-shine),0 1px 3px color-mix(in srgb, var(--text) 14%, transparent)}`,
    `html:root .btn-primary:not(.btn-ghost){background:${glossOver('var(--accent)')};border-color:color-mix(in srgb, black 12%, var(--accent));box-shadow:inset 0 1px 0 var(--aero-shine),0 2px 8px var(--aero-glow)}`,
    `html:root .btn.btn-selected{background:${glossOver('var(--selected-bg)')}}`,
    `html:root .btn:not(.btn-ghost):hover:not(:disabled){box-shadow:inset 0 1px 0 var(--aero-shine),0 0 0 3px var(--aero-glow)}`,
    `html:root .segmented button.active{background:${glossOver('var(--surface)')};box-shadow:inset 0 1px 0 var(--aero-shine),0 1px 3px color-mix(in srgb, var(--accent) 40%, transparent)}`,
    `html:root .app-title{text-shadow:0 1px 0 var(--aero-shine),0 0 18px var(--aero-glow)}`
  ].join('\n') + '\n'
}
